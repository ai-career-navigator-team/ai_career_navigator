import { Bell } from 'lucide-react'
import { useUser } from '../../context/user.js'
import { useLocale } from '../../lib/locale.js'

const options = [
  ['career_recommendations', 'Career Recommendations', '职业推荐', 'Get notified when your career recommendations are ready.', '职业推荐生成后收到通知。'],
  ['job_alerts', 'Job & Internship Alerts', '工作与实习提醒', 'Receive updates when a saved application changes status.', '已保存申请的状态变更时接收通知。'],
  ['learning_reminders', 'Learning Reminders', '学习提醒', 'Receive the learning reminders you schedule.', '接收你安排的学习提醒。'],
  ['roadmap_updates', 'Career Roadmap Updates', '职业路线图更新', 'Get notified when a roadmap is ready or a milestone is completed.', '路线图生成或完成里程碑时收到通知。'],
  ['platform_updates', 'Platform Updates', '平台更新', 'Receive published platform announcements.', '接收已发布的平台公告。'],
  ['cv_analysis_completed', 'CV Analysis Reports', '简历分析报告', 'Receive a notification when a CV analysis report is saved.', '简历分析报告保存后接收通知。'],
  ['email_notifications', 'Email Notifications', '邮件通知', 'Receive account notifications at your verified email address when delivery is available.', '邮件服务启用后，通过已验证邮箱接收账户通知。']
]

export default function NotificationSettings() {
  const { settings, settingsSaving, updateSettings } = useUser()
  const { t } = useLocale()
  return (
    <section className="settings-card">
      <div className="settings-card-header">
        <div className="settings-card-icon"><Bell size={24} /></div>
        <div>
          <h2>{t('Notification Preferences', '通知偏好')}</h2>
          <p>{t('Choose which notifications you want to receive.', '选择希望接收的通知。')}</p>
        </div>
      </div>
      <div className="settings-divider" />
      <div className="settings-notification-list">
        {options.filter(([key]) => key in settings.notification_settings).map(([key, en, zh, description, descriptionZh]) => {
          const enabled = settings.notification_settings[key]
          return (
            <div key={key} className="settings-notification-row">
              <div className="settings-option-content">
                <h3>{t(en, zh)}</h3>
                <p>{t(description, descriptionZh)}</p>
              </div>
              <button type="button" role="switch" aria-label={t(en, zh)} aria-checked={enabled}
                disabled={settingsSaving} className={`settings-toggle ${enabled ? 'active' : ''}`}
                onClick={() => updateSettings({ notification_settings: { [key]: !enabled } })}>
                <span className="settings-toggle-thumb" />
              </button>
            </div>
          )
        })}
      </div>
      <p className="settings-privacy-disclaimer">
        {t('In-app notifications appear in your inbox. Email delivery requires a verified address and a configured mail service.', '应用内通知会显示在收件箱中。邮件通知需要已验证的邮箱和已配置的邮件服务。')}
      </p>
    </section>
  )
}
