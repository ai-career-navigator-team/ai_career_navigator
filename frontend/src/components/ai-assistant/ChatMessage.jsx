import { useLocale } from '../../lib/locale.js'

// ==========================================
// PROJECT: AI CAREER
// COMPONENT: Chat Message
// PURPOSE: Display and edit chat messages
// ==========================================

import { useState, useRef, useEffect } from 'react'
import { Bot } from 'lucide-react'
import MessageActions from './MessageActions'

function fallbackNotice(reason, t) {
  switch (reason) {
    case 'daily_limit':
      return t('You reached your daily AI limit. This reply uses basic guidance.', '你已达到每日 AI 使用上限。本次回复提供基础建议。')
    case 'rate_limited':
      return t('AI requests are temporarily limited. This reply uses basic guidance. Try again shortly.', 'AI 请求暂时受限。本次回复提供基础建议，请稍后重试。')
    case 'provider_daily_limit':
    case 'quota_exceeded':
    case 'spending_limit':
      return t('The AI service reached a usage limit. This reply uses basic guidance.', 'AI 服务已达到使用上限。本次回复提供基础建议。')
    case 'not_configured':
      return t('The AI service has not been configured. This reply uses basic guidance.', 'AI 服务尚未配置。本次回复提供基础建议。')
    case 'timeout':
      return t('The AI service took too long to respond. This reply uses basic guidance.', 'AI 服务响应超时。本次回复提供基础建议。')
    default:
      return t('Basic guidance was used because the AI provider was unavailable for this reply.', '本次回复无法使用 AI 服务，因此提供了基础建议。')
  }
}

function ChatMessage({
  message,
  isSaved = false,
  isLoading = false,
  onSaveResponse,
  onEditMessage,
  onRegenerateResponse
}) {
  const { t } = useLocale()

  // 01. STATE

  const isUser = message.role === 'user'

  const [isCopied, setIsCopied] = useState(false)
  const [copyError, setCopyError] = useState('')

  const [isEditing, setIsEditing] = useState(false)
  const [editedContent, setEditedContent] = useState('')

  const copyTimeoutRef = useRef(null)


  // 02. CLEANUP

  useEffect(() => {

    return () => {
      clearTimeout(copyTimeoutRef.current)
    }

  }, [])


  // 03. COPY RESPONSE

  async function handleCopy() {

    setCopyError('')

    try {

      await navigator.clipboard.writeText(message.content)

      setIsCopied(true)

      clearTimeout(copyTimeoutRef.current)

      copyTimeoutRef.current = setTimeout(() => {
        setIsCopied(false)
      }, 2000)

    } catch (error) {

      setIsCopied(false)
      setCopyError(t('Unable to copy. Please try again.', '无法复制，请重试。'))

      console.error('Failed to copy response:', error)

    }
  }


  // 04. START EDITING

  function handleStartEdit() {

    if (!isUser || isLoading) return

    setEditedContent(message.content)
    setIsEditing(true)
  }


  // 05. CANCEL EDITING

  function handleCancelEdit() {

    setEditedContent('')
    setIsEditing(false)
  }


  // 06. SUBMIT EDITED MESSAGE

  function handleSubmitEdit(event) {

    event.preventDefault()

    const content = editedContent.trim()

    if (!content || isLoading || !onEditMessage) return

    if (content === message.content) {
      handleCancelEdit()
      return
    }

    onEditMessage(message.id, content)

    setIsEditing(false)
    setEditedContent('')
  }


  // 07. MESSAGE LAYOUT

  return (
    <div
      className={`assistant-message-row ${
        isUser
          ? 'assistant-message-user'
          : 'assistant-message-ai'
      }`}
    >

      {/* ASSISTANT AVATAR */}

      {!isUser && (
        <div className="assistant-message-avatar">
          <Bot size={22} strokeWidth={2} />
        </div>
      )}


      {/* MESSAGE CONTENT */}

      <div
        className={`assistant-message-content ${
          isEditing ? 'assistant-message-editing' : ''
        }`}
      >

        {isEditing ? (

          /* EDIT MESSAGE FORM */

          <form
            className="assistant-edit-form"
            onSubmit={handleSubmitEdit}
          >

            <textarea
              className="assistant-edit-textarea"
              value={editedContent}
              onChange={(event) =>
                setEditedContent(event.target.value)
              }
              aria-label={t('Edit your message', '编辑你的消息')}
              rows={3}
              autoFocus
            />

            <div className="assistant-edit-actions">

              <button
                type="button"
                className="assistant-edit-cancel"
                onClick={handleCancelEdit}
              >
                {t('Cancel', '取消')}
              </button>

              <button
                type="submit"
                className="assistant-edit-send"
                disabled={
                  !editedContent.trim() ||
                  isLoading ||
                  !onEditMessage
                }
              >
                {t('Send', '发送')}
              </button>

            </div>

          </form>

        ) : (

          <>

            {/* ORIGINAL MESSAGE */}

            <div className="assistant-message-bubble">
              {message.content}
            </div>


            {message.source === 'fallback' && (
              <p className="assistant-api-note">{fallbackNotice(message.reason, t)}</p>
            )}
            {/* MESSAGE ACTIONS */}


<MessageActions
  isUser={isUser}
  isCopied={isCopied}
  isSaved={isSaved}
  isLoading={isLoading}

  onCopy={!isUser ? handleCopy : undefined}

  onSave={
    !isUser && onSaveResponse
      ? () => onSaveResponse(message)
      : undefined
  }

  onEdit={
    isUser ? handleStartEdit : undefined
  }

  onRegenerate={
    !isUser && onRegenerateResponse
      ? () => onRegenerateResponse(message.id)
      : undefined
  }
/>


          </>

        )}

        {copyError && (
          <span
            className="assistant-copy-error"
            role="alert"
          >
            {copyError}
          </span>
        )}

      </div>

    </div>
  )
}

export default ChatMessage
