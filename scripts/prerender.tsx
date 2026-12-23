import { Fragment } from 'react';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { renderToString, renderToStaticMarkup } from 'react-dom/server';
import { voucherSalesEnabled, voucherChristmasSalesEnabled } from '../src/voucher-checkout';
import App from '../src/App';
import { KennenlernenPage, PaidSessionPage } from '../src/pages';
import { TenSessionsV2 } from '../src/components/TenSessionsV2';
import { ImpressumPage } from '../src/components/ImpressumPage';
import { DatenschutzPage } from '../src/components/DatenschutzPage';

const site = 'https://www.loslasszen.de';
const pages = [
  { path: '/', Page: App, title: 'Ganzheitliche Körperarbeit in Eberswalde | loslasszen',
    description: 'Philipp Traubert bietet nicht-medizinische Körperarbeit in Eberswalde an. Erfahre, wie eine Sitzung abläuft und was dein erster Termin kostet.' },
  { path: '/kennenlernen', Page: KennenlernenPage, title: 'Körperarbeit kennenlernen in Eberswalde für 60 € | loslasszen',
    description: 'Deine erste Sitzung bei Philipp Traubert dauert 60 Minuten und kostet 60 €. Erfahre, was dich in der Schillerstraße 3 in Eberswalde erwartet.' },
  { path: '/sitzung', Page: PaidSessionPage, title: 'Körperarbeit in Eberswalde – Ablauf und Preise | loslasszen',
    description: 'Eine reguläre Sitzung bei Philipp Traubert dauert 60 Minuten und kostet 120 €. Hier findest du den Ablauf, die Adresse und die Online-Buchung.' },
  { path: '/zehn-schritte', Page: TenSessionsV2, title: 'Die zehn Sitzungen im Überblick | loslasszen',
    description: 'Entdecke die vier Phasen der Körperarbeit bei loslasszen in Eberswalde und erfahre, wie die zehn Sitzungen aufeinander aufbauen.' },
  { path: '/impressum', Page: ImpressumPage, title: 'Impressum und Kontakt | loslasszen Eberswalde',
    description: 'Adresse, Telefonnummer, E-Mail und Anbieterangaben von Philipp Traubert, loslasszen Körperarbeit in Eberswalde.' },
  { path: '/datenschutz', Page: DatenschutzPage, title: 'Datenschutzerklärung | loslasszen',
    description: 'Informationen zum Datenschutz bei loslasszen Körperarbeit in Eberswalde.' },
];

const business = {
  '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': site + '/#praxis',
  name: 'loslasszen Körperarbeit', url: site + '/', image: site + '/og-image.jpg',
  telephone: '+4915256934647', email: 'jetzt@loslasszen.de',
  address: { '@type': 'PostalAddress', streetAddress: 'Schillerstraße 3',
    postalCode: '16225', addressLocality: 'Eberswalde', addressCountry: 'DE' },
  founder: { '@type': 'Person', name: 'Philipp Traubert' },
  makesOffer: [
    { name: 'Kennenlern-Sitzung', path: '/kennenlernen', price: 60 },
    { name: 'Reguläre Sitzung', path: '/sitzung', price: 120 },
  ].map(({ name, path, price }) => ({
    '@type': 'Offer', price, priceCurrency: 'EUR', url: site + path,
    itemOffered: { '@type': 'Service', name, serviceType: 'Nicht-medizinische Körperarbeit',
      description: '60 Minuten Körperarbeit mit Philipp Traubert in Eberswalde' },
  })),
};

const template = await readFile('dist/index.html', 'utf8');
await writeFile('dist/private.html', template);
const showVouchers = import.meta.env.VITE_VOUCHER_PAGES_VISIBLE === 'true';
if (showVouchers || voucherSalesEnabled) await writeFile('dist/gutscheine.html', template);
if (showVouchers || voucherChristmasSalesEnabled) await writeFile('dist/weihnachtsangebot.html', template);

const phaseCss = (await readdir('dist/assets')).find(file => /^TenSessionsV2-.*\.css$/.test(file));
if (!phaseCss) throw new Error('Missing styles for /zehn-schritte');
for (const { path, Page, title, description } of pages) {
  const url = site + path;
  const head = renderToStaticMarkup(<>
    <title>{title}</title>
    {path === '/zehn-schritte' && <link rel="stylesheet" href={'/assets/' + phaseCss} />}
    <meta name="description" content={description} />
    <link rel="canonical" href={url} />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="de_DE" />
    <meta name="twitter:card" content="summary_large_image" />
    {Object.entries({ title, description, url, image: site + '/og-image.jpg' }).map(([key, value]) =>
      <Fragment key={key}><meta property={'og:' + key} content={value} /><meta name={'twitter:' + key} content={value} /></Fragment>)}
    {path === '/' && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(business) }} />}
  </>);
  const body = renderToString(<Page />);
  const html = template.replace(/<title>.*?<\/title>/, () => head)
    .replace('noindex, nofollow', 'index, follow')
    .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
  await writeFile('dist' + (path === '/' ? '/index' : path) + '.html', html);
}

const urls = pages.map(({ path }) => '  <url><loc>' + site + path + '</loc></url>');
await writeFile('dist/sitemap.xml', ['<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n'));
