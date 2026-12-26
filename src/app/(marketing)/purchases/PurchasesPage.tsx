import Link from 'next/link'
import { LegalFrame } from '@/app/(marketing)/legal/LegalFrame'
import { renderWithSupportEmail } from '@/app/(marketing)/legal/renderWithSupportEmail'
import type { LanguageCode } from '@/lib/i18n/constants'
import { getLegalContent } from '@/lib/legal/content'
import { PURCHASES_TEXTS } from './purchasesTexts'
import { PurchaseList } from './PurchaseList'
import { SignedInMenu } from './SignedInMenu'
import './PurchasesPage.css'

export function PurchasesPage({ lang }: { lang: LanguageCode }) {
    const texts = PURCHASES_TEXTS[lang]
    const [beforeLink, afterLink] = texts.receipt.receipt.split('{{link}}')

    return (
        <LegalFrame lang={lang} path="/purchases" headerActions={<SignedInMenu />}>
            <article className="legal__card">
                <header className="legal__doc-header">
                    <h1 className="legal__title">{texts.title}</h1>
                    <p className="legal__lead">{texts.lead}</p>
                </header>

                <PurchaseList lang={lang} texts={texts} />

                <section className="legal__section">
                    <h2 className="legal__heading">{texts.receipt.heading}</h2>
                    <p className="legal__paragraph">{texts.receipt.seller}</p>
                    <p className="legal__paragraph">
                        {beforeLink}
                        <a className="legal__email" href="https://link.com" target="_blank" rel="noopener noreferrer">
                            link.com
                        </a>
                        {afterLink}
                    </p>
                </section>

                <section className="legal__section">
                    <h2 className="legal__heading">{texts.refund.heading}</h2>
                    <p className="legal__paragraph">
                        {texts.refund.terms}{' '}
                        <Link href={`/${lang}/refund`} className="legal__email">
                            {getLegalContent(lang).nav.refund}
                        </Link>
                    </p>
                    <p className="legal__paragraph">{renderWithSupportEmail(texts.refund.how)}</p>
                </section>
            </article>
        </LegalFrame>
    )
}
