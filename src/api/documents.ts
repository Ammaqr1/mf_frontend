import { apiRequest } from './client'
import type { Page } from '@/components/Pagination'

export type UploadUrl = {
  document_id: string
  key: string
  url: string
  fields: Record<string, string>
}

export type DocumentItem = {
  id: string
  credential_id: string
  s3_key: string
  original_filename: string | null
  content_type: string
  size_bytes: number | null
  status: 'pending' | 'verified' | 'processing' | 'processed' | 'failed'
  error_message: string | null
  password_valid: boolean | null
  created_at: string
  verified_at: string | null
}

export function listDocuments(page = 1, perPage = 10, q = '') {
  return apiRequest<Page<DocumentItem>>(
    `/api/v1/documents?page=${page}&per_page=${perPage}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
    { method: 'GET' },
    true,
  )
}

export function getUploadUrl(filename: string, password?: string) {
  return apiRequest<UploadUrl>(
    '/api/v1/documents/upload-url',
    {
      method: 'POST',
      body: JSON.stringify({ filename, password: password || null }),
    },
    true,
  )
}

export function updateDocumentPassword(id: string, password: string) {
  return apiRequest<DocumentItem>(
    `/api/v1/documents/${id}/password`,
    { method: 'PATCH', body: JSON.stringify({ password }) },
    true,
  )
}

export function processDocument(id: string) {
  return apiRequest<DocumentItem>(
    `/api/v1/documents/${id}/process`,
    { method: 'POST' },
    true,
  )
}

export function cancelExtraction(id: string) {
  return apiRequest<DocumentItem>(
    `/api/v1/documents/${id}/cancel`,
    { method: 'POST' },
    true,
  )
}

export function verifyUpload(key: string) {
  return apiRequest<DocumentItem>(
    '/api/v1/documents/verify',
    { method: 'POST', body: JSON.stringify({ key }) },
    true,
  )
}

// Direct browser -> S3 upload with the presigned POST. Uses XHR for progress.
export function uploadToS3(
  upload: UploadUrl,
  file: File,
  onProgress?: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const form = new FormData()
    Object.entries(upload.fields).forEach(([k, v]) => form.append(k, v))
    // S3 requires the file field to be last.
    form.append('file', file)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', upload.url)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload to S3 failed (${xhr.status})`))
    xhr.onerror = () =>
      reject(new Error('Upload to S3 failed. Check the bucket CORS settings.'))
    xhr.send(form)
  })
}
