// Small, safe formatting for Hana's replies. Text only, never raw HTML.
const inline = (text: string) =>
  text.split(/(`[^`\n]+`|\*\*.+?\*\*|\*[^*\n]+\*)/).map((part, i) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{inline(part.slice(2, -2))}</strong>
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>
    return part
  })

export function Reply({ text }: { text: string }) {
  return (
    <div className="break-words">
      {text.split(/(```[\s\S]*?(?:```|$))/).map((block, i) => {
        if (block.startsWith('```')) {
          return <pre key={i} className="my-3 max-h-72 overflow-auto rounded-lg bg-black/50 p-3 text-xs leading-5"><code>{block.replace(/^```\w*\n?|```$/g, '')}</code></pre>
        }
        return block.split('\n').map((line, j) => {
          const key = `${i}-${j}`
          if (!line.trim()) return <div key={key} className="h-3" />
          if (/^\s*(\*\*\*|---|___)\s*$/.test(line)) return <hr key={key} className="border-white/15" />
          const heading = line.match(/^#{1,6}\s+(.*)$/)
          if (heading) return <p key={key} className="font-bold">{inline(heading[1].replace(/\*\*/g, ''))}</p>
          const item = line.match(/^(\s*)[*-]\s+(.*)$/)
          if (item) return <p key={key} className="relative pl-4" style={{ marginLeft: item[1].length ? '1rem' : 0 }}><span aria-hidden="true" className="absolute left-0">•</span>{inline(item[2])}</p>
          return <p key={key}>{inline(line)}</p>
        })
      })}
    </div>
  )
}
