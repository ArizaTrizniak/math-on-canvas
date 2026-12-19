import { Fragment } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import LanguageSwitch from '@/app/(marketing)/landing/widgets/LanguageSwitch/LandingLanguageSwitch'
import type { LanguageCode } from '@/lib/i18n/constants'
import { LEGAL_SLUGS, LEGAL_UPDATED_DATE, SUPPORT_EMAIL, SUPPORT_PHONE, type LegalSlug } from '@/lib/site'
import { formatLegalDate, getLegalContent } from '@/lib/legal/content'
import './LegalPage.css'

const logo = '/images/logo.svg'

interface LegalPageProps {
    lang: LanguageCode
    slug: LegalSlug
}

function renderWithSupportEmail(text: string) {
    const parts = text.split('{{email}}')
    if (parts.length === 1) return text
    return parts.map((part, idx) => (
        <Fragment key={idx}>
            {part}
            {idx < parts.length - 1 && (
                <a className="legal__email" href={`mailto:${SUPPORT_EMAIL}`}>
                    {SUPPORT_EMAIL}
                </a>
            )}
        </Fragment>
    ))
}

export function LegalPage({ lang, slug }: LegalPageProps) {
    const bundle = getLegalContent(lang)
    const page = bundle.pages[slug]
    const formattedDate = formatLegalDate(lang, LEGAL_UPDATED_DATE)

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
                    <LanguageSwitch currentLang={lang} pathSuffix={`/${slug}`} />
                    <Link href={`/${lang}/pricing`} className="legal__header-link">
                        {bundle.nav.pricing}
                    </Link>
                </div>
            </header>

            <main className="legal__main">
                <nav className="legal__tabs" aria-label={bundle.nav.legalMenu}>
                    {LEGAL_SLUGS.map((item) => (
                        <Link
                            key={item}
                            href={`/${lang}/${item}`}
                            className={`legal__tab${item === slug ? ' legal__tab--active' : ''}`}
                            aria-current={item === slug ? 'page' : undefined}
                        >
                            {bundle.nav[item]}
                        </Link>
                    ))}
                </nav>

                <article className="legal__card">
                    <header className="legal__doc-header">
                        <h1 className="legal__title">{page.title}</h1>
                        <p className="legal__updated">
                            {bundle.lastUpdated.replaceAll('{{date}}', formattedDate)}
                        </p>
                        <p className="legal__lead">{renderWithSupportEmail(page.lead)}</p>
                    </header>

                    {page.sections.map((section) => (
                        <section className="legal__section" key={section.heading}>
                            <h2 className="legal__heading">{section.heading}</h2>
                            {section.paragraphs.map((paragraph, index) => (
                                <p className="legal__paragraph" key={index}>
                                    {renderWithSupportEmail(paragraph)}
                                </p>
                            ))}
                            {section.bullets && section.bullets.length > 0 && (
                                <ul className="legal__list">
                                    {section.bullets.map((bullet, index) => (
                                        <li className="legal__list-item" key={index}>
                                            {renderWithSupportEmail(bullet)}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    ))}

                    <section className="legal__contact" aria-labelledby="legal-contact-heading">
                        <h2 id="legal-contact-heading" className="legal__heading">
                            {bundle.contactHeading}
                        </h2>
                        <p className="legal__paragraph">
                            {renderWithSupportEmail(bundle.contactBody)}
                        </p>
                        {SUPPORT_PHONE && (
                            <p className="legal__paragraph">
                                {bundle.contactPhone.replaceAll('{{phone}}', SUPPORT_PHONE)}
                            </p>
                        )}
                    </section>
                </article>
            </main>

            <footer className="legal__footer">
                <nav className="legal__footer-nav" aria-label={bundle.nav.legalMenu}>
                    <Link href={`/${lang}`} className="legal__footer-link">
                        {bundle.nav.home}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link href={`/${lang}/pricing`} className="legal__footer-link">
                        {bundle.nav.pricing}
                    </Link>
                    {LEGAL_SLUGS.map((item) => (
                        <Fragment key={item}>
                            <span aria-hidden="true">·</span>
                            <Link href={`/${lang}/${item}`} className="legal__footer-link">
                                {bundle.nav[item]}
                            </Link>
                        </Fragment>
                    ))}
                </nav>
            </footer>
        </div>
    )
}
