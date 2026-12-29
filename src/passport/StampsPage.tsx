import type { ComponentProps } from 'react';
import { useI18n } from '../i18n/context';
import { Page } from './Page';
import { Stamp } from './Stamp';
import { tiltOf, type Stamped } from './stamps';

interface Props extends Pick<ComponentProps<typeof Page>, 'scene' | 'dark' | 'bound' | 'along'> {
  stamps: readonly Stamped[];
}
/** Up to six stamps, each where its turn put it. */
export function StampsPage({ stamps, ...page }: Props) {
  const { t } = useI18n();
  return (
    <Page bare {...page}>
      {stamps.length ? (
        <ul className="stamps" data-n={stamps.length} aria-label={t.passport.stamps}>
          {stamps.map(({ key, design, ...print }) => (
            <li
              key={key}
              data-place={print.place ?? ''}
              data-won={print.won}
              style={{ '--tilt': tiltOf(print.at) }}
            >
              <span className="said">
                {print.title}, {t.passport.onDay(print.at)}
                {print.place !== null &&
                  `, ${print.won ? t.passport.won : t.passport.place(print.place)}`}
              </span>
              <Stamp design={design} print={print} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="none">{t.passport.none}</p>
      )}
    </Page>
  );
}
