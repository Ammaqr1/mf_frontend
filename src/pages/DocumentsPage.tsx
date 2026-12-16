import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Download, FileUp, Info, Plus, Search, X } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'
import { downloadFile } from '@/api/client'
import {
  getUploadUrl,
  uploadToS3,
  listDocuments,
  verifyUpload,
  updateDocumentPassword,
  processDocument,
  cancelExtraction,
  type DocumentItem,
} from '@/api/documents'

const ERROR_PREVIEW_CHARS = 120

// Circled "i" next to a failed status; click to read the error, long ones are
// truncated with a More / Less toggle.
function ErrorInfo({ message }: { message: string }) {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const long = message.length > ERROR_PREVIEW_CHARS
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Show error"
        title="Show error"
        className="text-destructive hover:opacity-80"
      >
        <Info className="size-4" />
      </button>
      {open && (
        <div className="absolute left-6 top-0 z-20 w-72 rounded-md border bg-popover p-3 text-xs text-destructive shadow-md">
          <p className="break-words">
            {long && !expanded ? `${message.slice(0, ERROR_PREVIEW_CHARS)}…` : message}
          </p>
          {long && (
            <button
              type="button"
              className="mt-1 font-medium underline"
              onClick={() => setExpanded((e) => !e)}
            >
              {expanded ? 'Less' : 'More'}
            </button>
          )}
        </div>
      )}
    </span>
  )
}

const MAX_SIZE = 50 * 1024 * 1024

type Stage = 'idle' | 'uploading' | 'verifying' | 'done' | 'error'

export function DocumentsPage() {
  const { user, isLoading } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 })
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<DocumentItem | null>(null)
  const [docs, setDocs] = useState<DocumentItem[] | null>(null)
  const [newPasswords, setNewPasswords] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [rowError, setRowError] = useState<Record<string, string>>({})
  const [watching, setWatching] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dropRef = useRef<(f: File) => void>(() => {})

  // Drag & drop a PDF anywhere on the page (or onto the dialog's drop zone).
  useEffect(() => {
    let depth = 0
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth++
      setDragging(true)
    }
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault() // required, or the browser opens the file
    }
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setDragging(false)
      const f = e.dataTransfer?.files?.[0]
      if (f) dropRef.current(f)
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [])
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')

  // debounce typing; a new query restarts from page 1
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  async function onProcess(id: string) {
    setSavingId(id)
    setRowError((r) => ({ ...r, [id]: '' }))
    try {
      // returns immediately with status "processing"; polling picks up the result
      const updated = await processDocument(id)
      setDocs((list) => (list ?? []).map((d) => (d.id === id ? updated : d)))
    } catch (err) {
      setRowError((r) => ({
        ...r,
        [id]: err instanceof Error ? err.message : 'Processing failed',
      }))
    } finally {
      setSavingId(null)
    }
  }

  async function onCancel(id: string) {
    try {
      const updated = await cancelExtraction(id)
      setDocs((list) => (list ?? []).map((d) => (d.id === id ? updated : d)))
      setWatching(false)
    } catch (err) {
      setRowError((r) => ({
        ...r,
        [id]: err instanceof Error ? err.message : 'Could not cancel',
      }))
    }
  }

  async function onUpdatePassword(id: string) {
    const pw = newPasswords[id]
    if (!pw) return
    setSavingId(id)
    setRowError((r) => ({ ...r, [id]: '' }))
    try {
      const updated = await updateDocumentPassword(id, pw)
      setDocs((list) => (list ?? []).map((d) => (d.id === id ? updated : d)))
      if (updated.password_valid === false) {
        setRowError((r) => ({ ...r, [id]: 'That password is still incorrect.' }))
      } else {
        setNewPasswords((p) => ({ ...p, [id]: '' }))
      }
    } catch (err) {
      setRowError((r) => ({
        ...r,
        [id]: err instanceof Error ? err.message : 'Update failed',
      }))
    } finally {
      setSavingId(null)
    }
  }

  const refresh = useCallback(async (p: number, q: string) => {
    try {
      const res = await listDocuments(p, 10, q)
      setDocs(res.items)
      setMeta({ total: res.total, totalPages: res.total_pages })
    } catch {
      setDocs((d) => d ?? [])
    }
  }, [])

  useEffect(() => {
    if (!user) return
    setDocs(null)
    void refresh(page, query)
  }, [user, page, query, refresh])

  // Extraction runs in the background: poll while any document is being
  // processed (or a just-uploaded one hasn't started yet).
  const extracting =
    !!docs?.some(
      (d) =>
        d.status === 'processing' ||
        (watching && d.status === 'verified' && d.password_valid !== false),
    )
  useEffect(() => {
    if (!user) return
    if (!extracting) {
      setWatching(false)
      return
    }
    const t = setInterval(() => void refresh(page, query), 10000)
    return () => clearInterval(t)
  }, [user, extracting, page, query, refresh])

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />

  const busy = stage === 'uploading' || stage === 'verifying'

  function onOpenChange(next: boolean) {
    if (!next && busy) return
    setOpen(next)
    if (next) {
      setFile(null)
      setPassword('')
      setError(null)
      setResult(null)
      setStage('idle')
      setProgress(0)
    }
  }

  function onSelect(e: React.ChangeEvent<HTMLInputElement>) {
    pickFile(e.target.files?.[0] ?? null)
  }

  function pickFile(picked: File | null) {
    setResult(null)
    setError(null)
    setStage('idle')
    setProgress(0)

    if (picked && picked.type !== 'application/pdf') {
      setFile(null)
      setError('Please select a PDF file.')
      return
    }
    if (picked && picked.size > MAX_SIZE) {
      setFile(null)
      setError('PDF must be 50 MB or smaller.')
      return
    }
    setFile(picked)
  }

  // a PDF dropped on the page opens the upload dialog with it already selected
  dropRef.current = (f: File) => {
    if (busy) return
    if (!open) onOpenChange(true)
    pickFile(f)
  }

  async function onUpload() {
    if (!file) return
    setError(null)
    setResult(null)
    try {
      setStage('uploading')
      setProgress(0)
      const upload = await getUploadUrl(file.name, password)
      await uploadToS3(upload, file, setProgress)

      setStage('verifying')
      const verified = await verifyUpload(upload.key)

      setResult(verified)
      setWatching(true)
      // newest uploads are on page 1
      setSearch('')
      setQuery('')
      if (page === 1) void refresh(1, '')
      else setPage(1)
      setStage('done')
      setFile(null)
      setPassword('')
      if (inputRef.current) inputRef.current.value = ''
      if (verified.password_valid !== false) setOpen(false)
    } catch (err) {
      setStage('error')
      setError(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  return (
    <AppShell
      title="Documents"
      actions={
        <Button
          size="icon"
          onClick={() => onOpenChange(true)}
          aria-label="Upload document"
          title="Upload document"
        >
          <Plus />
        </Button>
      }
    >
      {dragging && !open && (
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-background/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-primary px-16 py-12 text-lg font-medium">
            <FileUp className="size-8 text-primary" />
            Drop the PDF to upload
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload statement</DialogTitle>
            <DialogDescription>
              Select a PDF (max 50 MB). It uploads directly to secure storage and
              is then verified.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              onChange={onSelect}
              disabled={busy}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className={`flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed px-4 py-8 text-center text-sm transition-colors ${
                dragging ? 'border-primary bg-primary/10' : 'hover:bg-muted/50'
              }`}
            >
              <FileUp className="size-6 text-muted-foreground" />
              {file ? (
                <>
                  <span className="font-medium">{file.name}</span>
                  <span className="text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(2)} MB · click or drop to replace
                  </span>
                </>
              ) : (
                <>
                  <span className="font-medium">Drag &amp; drop a PDF here</span>
                  <span className="text-muted-foreground">or click to browse · max 50 MB</span>
                </>
              )}
            </button>
            <div className="space-y-1">
              <label htmlFor="pdf-password" className="text-sm font-medium">
                PDF password <span className="text-muted-foreground">(optional)</span>
              </label>
              <input
                id="pdf-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                placeholder="Only if the PDF is password-protected"
                className="block w-full rounded-md border bg-background px-3 py-1.5 text-sm"
              />
            </div>
            {stage === 'uploading' && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">Uploading… {progress}%</p>
              </div>
            )}
            {stage === 'verifying' && (
              <p className="text-sm text-muted-foreground">Verifying…</p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
            {result?.password_valid === false && (
              <p className="text-sm text-destructive">
                ⚑ The PDF password is missing or wrong. The file was saved — update
                the password in the table.
              </p>
            )}
            <Button onClick={onUpload} disabled={!file || busy} className="w-full">
              {busy ? 'Working…' : 'Upload & verify'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by file name"
          className="pl-8"
          aria-label="Search documents"
          name="documents-search"
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore
        />
      </div>

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead className="w-[40%]">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs === null
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : null}

            {docs?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  {query ? `No documents match “${query}”.` : 'No uploads yet. Use the + button to upload a statement.'}
                </TableCell>
              </TableRow>
            ) : null}

            {docs?.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="max-w-64 font-medium">
                  <span className="flex items-center gap-2">
                    {d.password_valid === false && (
                      <span title="Wrong or missing password" className="text-destructive">
                        ⚑
                      </span>
                    )}
                    <span className="truncate">{d.original_filename ?? d.id}</span>
                  </span>
                </TableCell>
                <TableCell>
                  {d.size_bytes ? `${(d.size_bytes / 1024 / 1024).toFixed(2)} MB` : '—'}
                </TableCell>
                <TableCell>
                  {d.status === 'processing' ||
                  (watching && d.status === 'verified' && d.password_valid !== false) ? (
                    <div className="flex items-center gap-2">
                      <div className="w-28 space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded bg-muted">
                          <div className="h-full w-1/3 animate-pulse rounded bg-primary" />
                        </div>
                        <p className="text-xs text-muted-foreground">Extracting…</p>
                      </div>
                      {d.credential_id === user.id || user.is_admin ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-6"
                          onClick={() => void onCancel(d.id)}
                          aria-label="Cancel extraction"
                          title="Cancel extraction"
                        >
                          <X className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      {d.status}
                      {d.status === 'failed' && d.error_message ? (
                        <ErrorInfo message={d.error_message} />
                      ) : null}
                    </span>
                  )}
                </TableCell>
                <TableCell>{new Date(d.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mb-2"
                    title="Download unlocked PDF"
                    disabled={d.password_valid === false}
                    onClick={() =>
                      downloadFile(
                        `/api/v1/documents/${d.id}/download`,
                        d.original_filename ?? 'statement.pdf',
                      ).catch((e) => window.alert(e.message))
                    }
                  >
                    <Download className="size-3.5" /> Download
                  </Button>
                  {d.credential_id !== user.id && !user.is_admin ? null : d.password_valid === false ? (
                    <div className="space-y-1">
                      <div className="flex gap-2">
                        <input
                          type="password"
                          autoComplete="new-password"
                          placeholder="Enter correct PDF password"
                          value={newPasswords[d.id] ?? ''}
                          onChange={(e) =>
                            setNewPasswords((p) => ({ ...p, [d.id]: e.target.value }))
                          }
                          className="block w-full rounded-md border border-destructive bg-background px-3 py-1.5 text-sm"
                        />
                        <Button
                          size="sm"
                          onClick={() => onUpdatePassword(d.id)}
                          disabled={!newPasswords[d.id] || savingId === d.id}
                        >
                          {savingId === d.id ? 'Checking…' : 'Update'}
                        </Button>
                      </div>
                      {rowError[d.id] && (
                        <p className="text-xs text-destructive">{rowError[d.id]}</p>
                      )}
                    </div>
                  ) : d.status === 'verified' || d.status === 'failed' ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onProcess(d.id)}
                          disabled={savingId === d.id}
                        >
                          {savingId === d.id
                            ? 'Processing…'
                            : d.status === 'failed'
                              ? 'Retry processing'
                              : 'Process'}
                        </Button>
                      </div>
                      {rowError[d.id] && d.status !== 'failed' && (
                        <p className="text-xs text-destructive">{rowError[d.id]}</p>
                      )}
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {docs ? (
        <Pagination
          page={page}
          totalPages={meta.totalPages}
          total={meta.total}
          onPageChange={setPage}
        />
      ) : null}
    </AppShell>
  )
}
