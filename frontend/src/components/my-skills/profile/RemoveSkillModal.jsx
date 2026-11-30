import { useLocale } from '../../../lib/locale'
import { useId, useRef } from 'react'
import SkillDialog from './SkillDialog'
import useSkillMutation, { getSkillMutationMessage } from './useSkillMutation.js'

export default function RemoveSkillModal({ skill, onRemove, onDismiss }) {
  const { t } = useLocale()
  const id = useId()
  const cancelRef = useRef(null)
  const { pending, error, perform, isPending } = useSkillMutation()
  const storageMessage = getSkillMutationMessage(error, 'remove', t)

  function dismiss() {
    if (!isPending()) onDismiss()
  }

  function confirm(event) {
    event.preventDefault()
    void perform(() => onRemove(skill), onDismiss)
  }

  return (
    <SkillDialog
      className="remove-skill-dialog"
      titleId={`${id}-title`}
      descriptionId={`${id}-description`}
      initialFocus={cancelRef}
      onDismiss={dismiss}
    >
      <h2 id={`${id}-title`}>{t('Remove Skill?', '移除技能？')}</h2>
      <form onSubmit={confirm}>
        <div id={`${id}-description`} className="remove-skill-dialog__description">
          <p>{t(`Remove ${skill.name} from your skill profile?`, `要从技能档案中删除 ${skill.name} 吗？`)}</p>
          <p>{t('This also deletes its saved assessments, drafts, and development progress.', '此操作也会删除此技能的已保存评估、草稿和发展进度。')}</p>
        </div>
        {pending && <p role="status">{t('Removing skill…', '正在移除技能…')}</p>}
        {storageMessage && <p className="add-skill-dialog__error" role="alert">{storageMessage}</p>}
        <div className="skill-dialog__actions">
          <button ref={cancelRef} type="button" onClick={dismiss} aria-disabled={pending || undefined}>{t('Cancel', '取消')}</button>
          <button type="submit" className="skill-dialog__destructive" aria-disabled={pending || undefined}>{t('Remove Skill','移除技能')}</button>
        </div>
      </form>
    </SkillDialog>
  )
}
