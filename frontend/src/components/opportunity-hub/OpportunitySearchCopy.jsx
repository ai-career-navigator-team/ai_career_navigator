import { useState } from 'react'
import { copyPreparedSearchText, searchIssue } from '../../services/opportunitySearchErrors'

function focusCopyField(field) {
  if (field) {
    field.focus()
    field.select()
  }
}

function OpportunitySearchCopy({ label, getText, success, children }) {
  const [state, setState] = useState('idle')
  const manual = state === 'manual' ? getText() : ''
  const message = state === 'idle' ? '' : state === 'copied' ? success
    : searchIssue(manual ? 'clipboard-failed' : 'invalid-destination').message

  return (
    <>
      <button type="button" onClick={async () => {
        setState(await copyPreparedSearchText(getText, text => navigator.clipboard.writeText(text)))
      }}>{children}{label}</button>
      <div className="opportunity-copy-recovery">
        <p role="status">{message}</p>
        {manual && (
          <label>
            Copy URL manually
            <textarea readOnly rows={3} value={manual} ref={focusCopyField} />
          </label>
        )}
      </div>
    </>
  )
}

export default OpportunitySearchCopy
