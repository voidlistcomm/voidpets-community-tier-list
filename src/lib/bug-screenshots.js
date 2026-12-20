// Screenshot attachments for bug reports — pure helpers (no browser APIs),
// so they can be unit-tested in Node.
//
// Limits: at most MAX_BUG_SCREENSHOTS images, MAX_BUG_SCREENSHOT_BYTES each,
// images only. Uploads go to the public `bug-screenshots` Storage bucket
// (see supabase/migrations/20261219_bug_report_screenshots.sql) under a
// per-report folder, so filenames never collide between reports.

export const MAX_BUG_SCREENSHOTS = 3
export const MAX_BUG_SCREENSHOT_BYTES = 5 * 1024 * 1024
export const BUG_SCREENSHOTS_BUCKET = 'bug-screenshots'

// Validate a batch of newly picked files against the files already
// attached. `existing` and `incoming` are file-like objects with
// { name, type, size }. Returns
//   { accepted: File[], rejected: [{ name, reason }] }
// where reason is one of 'not-image' | 'too-big' | 'too-many'.
export function validateBugFiles(existing, incoming) {
  const accepted = []
  const rejected = []
  let count = existing.length
  for (const file of incoming) {
    if (!file.type || !file.type.startsWith('image/')) {
      rejected.push({ name: file.name, reason: 'not-image' })
      continue
    }
    if (file.size > MAX_BUG_SCREENSHOT_BYTES) {
      rejected.push({ name: file.name, reason: 'too-big' })
      continue
    }
    if (count >= MAX_BUG_SCREENSHOTS) {
      rejected.push({ name: file.name, reason: 'too-many' })
      continue
    }
    accepted.push(file)
    count += 1
  }
  return { accepted, rejected }
}

// Plain-English reason for a rejected file, for the toast.
export function bugFileRejectReason(reason) {
  if (reason === 'not-image') return 'is not an image'
  if (reason === 'too-big') return 'is bigger than 5 MB'
  return 'would be more than 3 screenshots'
}

// Storage path for one screenshot: bug-<report id>/<sanitised name>.
// The filename is stripped to safe characters so it is a valid object key.
export function bugScreenshotPath(reportId, fileName) {
  const safe = String(fileName || 'screenshot')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^\.+/, '')
    .replace(/-+$/, '') || 'screenshot'
  return `bug-${reportId}/${safe}`
}
