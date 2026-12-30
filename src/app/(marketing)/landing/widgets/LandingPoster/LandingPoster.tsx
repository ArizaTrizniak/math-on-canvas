import type landingEN from '@/lib/i18n/locales/en/landing.json'
import { LandingCTALink } from '../LandingCTALink/LandingCTALink'
import { PosterVideo } from './PosterVideo'
import './LandingPoster.css'

/** ANGLE PAIRS, the catalog poster shown in the video: 2×2 Letter sheets. */
const EXAMPLE_DOCUMENT_ID = '4e607050-012b-427d-8224-258c93811a16'

interface LandingPosterProps {
    t: (typeof landingEN)['posterFromSheets']
}

export function LandingPoster({ t }: LandingPosterProps) {
    return (
        <section className="landing__poster" aria-labelledby="landing-poster-title">
            <div className="landing__poster-copy">
                <h2 id="landing-poster-title">{t.title}</h2>
                <p>{t.description}</p>
                <ol className="landing__poster-steps">
                    {t.steps.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
                <div className="landing__poster-actions">
                    <LandingCTALink
                        href="/editor"
                        className="landing__cta landing__poster-cta"
                        testId="landing-poster"
                        location="poster"
                    >
                        {t.cta}
                    </LandingCTALink>
                    <LandingCTALink
                        href={`/editor?doc=${EXAMPLE_DOCUMENT_ID}`}
                        className="landing__poster-example"
                        testId="landing-poster-example"
                        location="poster-example"
                    >
                        {t.example}
                    </LandingCTALink>
                </div>
                <p className="landing__poster-note">{t.note}</p>
            </div>
            <PosterVideo label={t.videoLabel} playLabel={t.play} />
        </section>
    )
}
