import { AnimatePresence, motion } from 'framer-motion'
import { Check, ClipboardCopy, Download } from 'lucide-react'
import { useState } from 'react'
import { SPRING_MICRO } from '../motion'
import { useT } from '../i18n'

/** Copy Code / Import Code buttons with an inline paste field. */
export function CodeBar({ onCopy, onImport }: { onCopy: () => string | null; onImport: (code: string) => boolean }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const [importing, setImporting] = useState<string | null>(null)
  const [bad, setBad] = useState(false)
  const btn = 'flex items-center gap-1.5 rounded border border-line bg-ob-2/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-2 transition-colors duration-100 hover:border-white/20 hover:text-fg'
  const copy = async () => {
    const code = onCopy()
    if (!code) return
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }
  const submit = () => {
    if (importing && onImport(importing)) setImporting(null)
    else { setBad(true); setTimeout(() => setBad(false), 400) }
  }
  return (
    <div>
      <div className="flex gap-2">
        <motion.button whileTap={{ scale: 0.95 }} transition={SPRING_MICRO} onClick={copy} className={btn}>
          <span className="relative grid h-3 w-3 place-items-center">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span key={copied ? 'ok' : 'c'} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={SPRING_MICRO} className="absolute">
                {copied ? <Check size={11} className="text-emerald-400" /> : <ClipboardCopy size={11} />}
              </motion.span>
            </AnimatePresence>
          </span>
          {t(copied ? 'Copied' : 'Copy Code')}
        </motion.button>
        <motion.button whileTap={{ scale: 0.95 }} transition={SPRING_MICRO} onClick={() => setImporting(importing === null ? '' : null)} className={btn}>
          <Download size={11} /> {t('Import Code')}
        </motion.button>
      </div>
      <AnimatePresence>
        {importing !== null && (
          <motion.form
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: bad ? [0, -4, 4, 0] : 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.08 } }}
            transition={SPRING_MICRO}
            onSubmit={(e) => { e.preventDefault(); submit() }}
            className="mt-2 flex gap-2"
          >
            <input
              autoFocus
              value={importing}
              onChange={(e) => setImporting(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setImporting(null))}
              placeholder="MSRY-…"
              className={`num min-w-0 flex-1 rounded border bg-ob-2 px-2.5 py-1.5 text-[11px] text-fg outline-none placeholder:text-fg-3 ${bad ? 'border-red-400/60' : 'border-line focus:border-white/25'}`}
            />
            <button type="submit" className="rounded border border-fg bg-fg px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-ob-0">{t('Apply')}</button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
