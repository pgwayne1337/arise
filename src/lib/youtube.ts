/** Video-ID aus einem YouTube-Link (watch, youtu.be, shorts, live, embed) oder null */
export function youtubeId(url: string): string | null {
  const m = url.trim().match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/)
  return m ? m[1] : null
}

export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const youtubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1&hl=de`
