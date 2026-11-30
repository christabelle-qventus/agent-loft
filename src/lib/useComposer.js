import { useState } from 'react'

// Reply composer state: text plus any pasted images, and a send that posts
// both. Images are read as data URLs and sent inline.
export function useComposer(sessionId) {
  const [text, setText] = useState('')
  const [images, setImages] = useState([])
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState(null)

  const addFiles = (files) => {
    for (const file of files) {
      if (!file || !file.type?.startsWith('image/')) continue
      const reader = new FileReader()
      reader.onload = () => setImages(prev => [...prev, { id: `${file.name}-${prev.length}-${file.size}`, dataUrl: reader.result }])
      reader.readAsDataURL(file)
    }
  }
  const onPaste = (e) => {
    const items = [...(e.clipboardData?.items || [])]
    const files = items.filter(i => i.type?.startsWith('image/')).map(i => i.getAsFile()).filter(Boolean)
    if (files.length) { e.preventDefault(); addFiles(files) }
  }
  const onDrop = (e) => {
    const files = [...(e.dataTransfer?.files || [])]
    if (files.some(f => f.type?.startsWith('image/'))) { e.preventDefault(); addFiles(files) }
  }
  const removeImage = (id) => setImages(prev => prev.filter(x => x.id !== id))

  const send = async () => {
    if ((!text.trim() && images.length === 0) || sending) return
    setSending(true); setErr(null)
    try {
      const res = await fetch('/api/reply', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, text, kind: 'reply', images: images.map(i => ({ dataUrl: i.dataUrl })) }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`)
      setText(''); setImages([])
    } catch (e) { setErr(e.message) } finally { setSending(false) }
  }

  return { text, setText, images, removeImage, sending, err, onPaste, onDrop, send }
}
