import { Fragment, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import LanguageSwitch from '@/app/(marketing)/landing/widgets/LanguageSwitch/LandingLanguageSwitch'
import type { LanguageCode } from '@/lib/i18n/constants'
import { LEGAL_SLUGS } from '@/lib/site'
import { getLegalContent } from '@/lib/legal/content'
import './LegalPage.css'

const logo = '/images/logo.svg'

interface LegalFrameProps {
    lang: LanguageCode
    /** Path of the page after the language, for example `/refund`. */
    path: string
    headerActions?: ReactNode
    children: ReactNode
}

/** Header and footer of the text pages: legal documents and purchases. */
export function LegalFrame({ lang, path, headerActions, children }: LegalFrameProps) {
    const { nav } = getLegalContent(lang)

    return (
        <div className="legal">
            <div className="legal__texture" aria-hidden="true">
                <span className="legal__grid" />
            </div>

            <header className="legal__header">
                <Link href={`/${lang}`} className="legal__brand">
                    <Image
                        className="legal__brand-logo"
                        src={logo}
                        alt="Math on Canvas"
                        width={44}
                        height={44}
                        unoptimized
                    />
                    <span className="legal__brand-title">Math on Canvas</span>
                </Link>

                <div className="legal__header-actions">
                    <LanguageSwitch currentLang={lang} pathSuffix={path} />
                    <Link href={`/${lang}/pricing`} className="legal__header-link">
                        {nav.pricing}
                    </Link>
                    {headerActions}
                </div>
            </header>

            <main className="legal__main">{children}</main>

            <footer className="legal__footer">
                <nav className="legal__footer-nav" aria-label={nav.legalMenu}>
                    <Link href={`/${lang}`} className="legal__footer-link">
                        {nav.home}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link href={`/${lang}/pricing`} className="legal__footer-link">
                        {nav.pricing}
                    </Link>
                    {LEGAL_SLUGS.map((item) => (
                        <Fragment key={item}>
                            <span aria-hidden="true">·</span>
                            <Link href={`/${lang}/${item}`} className="legal__footer-link">
                                {nav[item]}
                            </Link>
                        </Fragment>
                    ))}
                </nav>
            </footer>
        </div>
    )
}
