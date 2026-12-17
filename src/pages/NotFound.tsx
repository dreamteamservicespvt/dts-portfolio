import { Link } from 'react-router-dom'
import { useLang } from '../i18n/lang'

export default function NotFound() {
  const { t } = useLang()
  return (
    <section className="container-x grid min-h-[62vh] place-items-center py-20 text-center">
      <div>
        <p className="text-grad text-[96px] font-bold leading-none tracking-[-0.05em]">404</p>
        <h1 className="mt-4 text-[32px] font-bold tracking-[-0.02em]">{t('notfound.title')}</h1>
        <p className="mt-2 text-[18px] text-ink-2">{t('notfound.sub')}</p>
        <Link to="/" className="btn-primary mt-8">
          {t('notfound.home')}
        </Link>
      </div>
    </section>
  )
}
