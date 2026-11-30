const LINE_SEPARATOR = String.fromCharCode(0x2028)
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029)
const UNSAFE_IN_SCRIPT = new RegExp(`[<>&${LINE_SEPARATOR}${PARAGRAPH_SEPARATOR}]`, 'g')

function unicodeEscape(char: string): string {
    return '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')
}

// JSON.stringify returns undefined for undefined and for a function, and the replace
// call below would then throw during render. The type only admits an object that
// carries a JSON-LD context, so the compiler rejects those calls.
export interface JsonLdDocument {
    '@context': string
    [key: string]: unknown
}

// JSON.stringify leaves "<" as is, and the HTML parser ends a script element at the
// first "</script" it sees, wherever it is. Catalog titles and descriptions come from
// the documents service, so a value with "</script>" in it would close the element
// and the rest would be parsed as HTML. The escaped form is the same string to a JSON
// parser and has no "<" for the HTML parser to find.
export function serializeJsonLd(data: JsonLdDocument): string {
    return JSON.stringify(data).replace(UNSAFE_IN_SCRIPT, unicodeEscape)
}
