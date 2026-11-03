import { useEffect, useState } from 'react'

// Ctrl+Alt+D. Matched on event.code because Option changes event.key on macOS.
const isMagicKey = (event) =>
  event.ctrlKey && event.altKey && !event.shiftKey && !event.metaKey && event.code === 'KeyD'

// Hidden shortcut that toggles delete actions on. Switches back off whenever `scope`
// changes (e.g. the current view) so delete never stays armed across views.
const useMagicDeleteKey = (scope) => {
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!isMagicKey(event)) return
      event.preventDefault()
      if (!event.repeat) setIsActive((prev) => !prev)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      setIsActive(false)
    }
  }, [scope])

  return isActive
}

export default useMagicDeleteKey
