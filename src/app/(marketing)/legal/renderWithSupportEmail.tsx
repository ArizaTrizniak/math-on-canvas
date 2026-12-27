import { Fragment } from 'react'
import { SUPPORT_EMAIL } from '@/lib/site'

export function renderWithSupportEmail(text: string) {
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
