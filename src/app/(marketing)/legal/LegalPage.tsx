import Link from 'next/link'
import type { LanguageCode } from '@/lib/i18n/constants'
import { LEGAL_SLUGS, LEGAL_UPDATED_DATE, SUPPORT_PHONE, type LegalSlug } from '@/lib/site'
import { formatLegalDate, getLegalContent } from '@/lib/legal/content'
import { LegalFrame } from './LegalFrame'
import { renderWithSupportEmail } from './renderWithSupportEmail'

interface LegalPageProps {
    lang: LanguageCode
    slug: LegalSlug
}

export function LegalPage({ lang, slug }: LegalPageProps) {
    const bundle = getLegalContent(lang)
    const page = bundle.pages[slug]
    const formattedDate = formatLegalDate(lang, LEGAL_UPDATED_DATE)

    return (
        <LegalFrame lang={lang} path={`/${slug}`}>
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
        </LegalFrame>
    )
}
