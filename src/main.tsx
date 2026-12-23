import type { ComponentType } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import { ImpressumPage } from "./components/ImpressumPage.tsx";
import { DatenschutzPage } from "./components/DatenschutzPage.tsx";
import { KennenlernenPage, PaidSessionPage } from "./pages.tsx";
import { voucherChristmasSalesEnabled, voucherSalesEnabled } from './voucher-checkout';
import "./styles/main.css";

const path = window.location.pathname.replace(/\/+$/, '') || '/';
const voucherPagesVisible = import.meta.env.VITE_VOUCHER_PAGES_VISIBLE === 'true';

if (path === '/kostenlos') {
  window.location.replace('/kennenlernen');
}

if (path === '/visitenkarte') {
  window.location.replace('/kennenlernen?utm_source=visitenkarte&utm_medium=qr&utm_campaign=visitenkarte&utm_content=visitenkarte');
}

const flyerMatch = path.match(/^\/f\/(\d{1,4})$/);
if (flyerMatch) {
  const code = flyerMatch[1].padStart(3, '0');
  const target = `/kennenlernen?utm_source=flyer&utm_medium=qr&utm_campaign=flyer&utm_content=${code}`;
  window.location.replace(target);
}

const routeMap: Record<string, ComponentType> = {
  '/': App,
  '/impressum': ImpressumPage,
  '/datenschutz': DatenschutzPage,
  '/sitzung': PaidSessionPage,
  '/kennenlernen': KennenlernenPage,
};

const Page = routeMap[path];

const container = document.getElementById("root")!;
function mount(page: React.ReactElement) {
  if (container.hasChildNodes()) hydrateRoot(container, page);
  else createRoot(container).render(page);
}

if (path === '/kaufbestaetigung') {
  document.title = 'Gutscheinbestellung | loslasszen';
  void import('./components/PurchaseConfirmation').then(({ PurchaseConfirmation }) => {
    mount(<PurchaseConfirmation />);
  });
} else if (path === '/nachspueren') {
  document.title = 'Zeit zum Nachspüren | loslasszen';
  void import('./components/ReflectionPage').then(({ ReflectionPage }) => {
    mount(<ReflectionPage />);
  });
} else if (path === '/zehn-schritte') {
  void import('./components/TenSessionsV2').then(({ TenSessionsV2 }) => {
    mount(<TenSessionsV2 />);
  });
} else if ((import.meta.env.DEV || voucherPagesVisible || voucherChristmasSalesEnabled) && path === '/weihnachtsangebot') {
  document.title = 'Weihnachtsgutschein für Körperarbeit in Eberswalde | loslasszen';
  void import('./components/ChristmasVoucherPage').then(({ ChristmasVoucherPage }) => {
    mount(<ChristmasVoucherPage />);
  });
} else if ((import.meta.env.DEV || voucherPagesVisible || voucherSalesEnabled) && path === '/gutscheine') {
  document.title = 'Gutscheine | loslasszen';
  void import('./components/GiftVoucherPage').then(({ GiftVoucherPage }) => {
    mount(<GiftVoucherPage />);
  });
} else if (import.meta.env.DEV && path === '/gutschein-email-vorschau') {
  void import('./components/GiftVoucherEmailPreview').then(({ GiftVoucherEmailPreview }) => {
    mount(<GiftVoucherEmailPreview />);
  });
} else if (import.meta.env.DEV && path === '/gutschein-vorschau') {
  void import('./components/GiftVoucherPreview').then(({ GiftVoucherPreview }) => {
    mount(<GiftVoucherPreview />);
  });
} else if (path.startsWith('/gutschein/')) {
  void import('./components/GiftVoucherRecipient').then(({ GiftVoucherRecipient }) => {
    mount(<GiftVoucherRecipient offerId={path.slice('/gutschein/'.length)} />);
  });
} else if (Page) {
  mount(<Page />);
} else if (!flyerMatch && !['/kostenlos', '/visitenkarte'].includes(path)) {
  mount(<main><h1>Seite nicht gefunden</h1><a href="/">Zur Startseite</a></main>);
}
