import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AppShell } from '@/components/AppShell'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/context/AuthContext'
import {
  getUploadUrl,
  uploadToS3,
  listDocuments,
  verifyUpload,
  updateDocumentPassword,
  processDocument,
  type DocumentItem,
} from '@/api/documents'

const MAX_SIZE = 50 * 1024 * 1024

type Stage = 'idle' | 'uploading' | 'verifying' | 'done' | 'error'

export function DocumentsPage() {
  const { user, isLoading } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<DocumentItem | null>(null)
  const [docs, setDocs] = useState<DocumentItem[]>([])
  const [newPasswords, setNewPasswords] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [rowError, setRowError] = useState<Record<string, string>>({})

  async function onProcess(id: string) {
    setSavingId(id)
    setRowError((r) => ({ ...r, [id]: '' }))
    try {
      const updated = await processDocument(id)
      setDocs((list) => list.map((d) => (d.id === id ? updated : d)))
      if (updated.status === 'failed') {
        setRowError((r) => ({
          ...r,
          [id]: updated.error_message ?? 'Processing failed',
        }))
      }
    } catch (err) {
      setRowError((r) => ({
        ...r,
        [id]: err instanceof Error ? err.message : 'Processing failed',
      }))
    } finally {
      setSavingId(null)
    }
  }

  async function onUpdatePassword(id: string) {
    const pw = newPasswords[id]
    if (!pw) return
    setSavingId(id)
    setRowError((r) => ({ ...r, [id]: '' }))
    try {
      const updated = await updateDocumentPassword(id, pw)
      setDocs((list) => list.map((d) => (d.id === id ? updated : d)))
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

  const refresh = useCallback(async () => {
    try {
      setDocs(await listDocuments())
    } catch {
      /* list is best-effort */
    }
  }, [])

  useEffect(() => {
    if (user) void refresh()
  }, [user, refresh])

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />

  function onSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null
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
      void refresh()
      setStage('done')
      setFile(null)
      setPassword('')
      if (inputRef.current) inputRef.current.value = ''
    } catch (err) {
      setStage('error')
      setError(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  const busy = stage === 'uploading' || stage === 'verifying'

  return (
    <AppShell title="Documents">
      <Card>
        <CardHeader>
          <CardTitle>Upload statement</CardTitle>
          <CardDescription>
            Select a PDF (max 50 MB). It uploads directly to secure storage and
            is then verified.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            onChange={onSelect}
            disabled={busy}
            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5"
          />

          {file && (
            <p className="text-sm text-muted-foreground">
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          )}

          <div className="space-y-1">
            <label htmlFor="pdf-password" className="text-sm font-medium">
              PDF password <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              id="pdf-password"
              type="password"
              autoComplete="off"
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

          {result && (
            <p className="text-sm text-green-600">
              Verified and saved: {result.original_filename}
            </p>
          )}
          {result?.password_valid === false && (
            <p className="text-sm text-destructive">
              ⚑ The PDF password is missing or wrong. The file was saved — update
              the password in the list below.
            </p>
          )}

          <Button onClick={onUpload} disabled={!file || busy}>
            {busy ? 'Working…' : 'Upload & verify'}
          </Button>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Your documents</CardTitle>
        </CardHeader>
        <CardContent>
          {docs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No uploads yet.</p>
          ) : (
            <ul className="divide-y text-sm">
              {docs.map((d) => (
                <li key={d.id} className="py-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 truncate">
                      {d.password_valid === false && (
                        <span title="Wrong or missing password" className="text-destructive">
                          ⚑
                        </span>
                      )}
                      <span className="truncate">{d.original_filename ?? d.id}</span>
                    </span>
                    <span className="ml-4 shrink-0 text-muted-foreground">
                      {d.size_bytes ? `${(d.size_bytes / 1024 / 1024).toFixed(2)} MB · ` : ''}
                      {d.status} · {new Date(d.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {d.password_valid !== false &&
                    (d.status === 'verified' || d.status === 'failed') && (
                      <div className="mt-2 space-y-1">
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
                          {d.status === 'failed' && d.error_message && (
                            <span className="text-xs text-destructive">
                              {d.error_message}
                            </span>
                          )}
                        </div>
                        {rowError[d.id] && d.status !== 'failed' && (
                          <p className="text-xs text-destructive">{rowError[d.id]}</p>
                        )}
                      </div>
                    )}
                  {d.password_valid === false && (
                    <div className="mt-2 space-y-1">
                      <div className="flex gap-2">
                        <input
                          type="password"
                          autoComplete="off"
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
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </AppShell>
  )
}
