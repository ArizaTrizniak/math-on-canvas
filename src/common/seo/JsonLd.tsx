import { serializeJsonLd, type JsonLdDocument } from './serializeJsonLd'

export function JsonLd({ data }: { data: JsonLdDocument }) {
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}
