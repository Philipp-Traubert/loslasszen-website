# loslasszen Weihnachtsgutscheine

## Weihnachtsaktion 2026

Die Seite `/weihnachtsangebot` bietet die Kennenlern-Sitzung für 60 € an. Nur dieser Kauf berechtigt nach der Teilnahme zum einmaligen Bonus von 20 €. Der reguläre Gutschein für 60 € hat keinen Bonus. Die Seite zeigt auch einen Gutschein für Bestandskund:innen für 100 €. Die Grenze beträgt fünf Gutscheine pro Person. Der Server zählt anhand der normalisierten E-Mail-Adresse. Eine Person mit mehreren Adressen wird nicht erkannt.

Die Vorschau läuft mit `npm run dev`. Unter `/gutschein-vorschau` steht ein personalisierbares Muster. Die reguläre Seite `/gutscheine` benötigt alle fünf regulären Zahlungslinks. Das Weihnachtsangebot hat einen eigenen Schalter im Code. Der reguläre Verkauf und das Kennenlern-Angebot nutzen `VITE_VOUCHER_SALES_ENABLED=true`. Für Bestandskund:innen gilt der separate Schalter am Ende dieser Anleitung. Echte Gutscheine bleiben auch bei ausgeschaltetem Verkauf abrufbar. Die Weitergabe ist vor der ersten Einlösung vorgesehen. Jedes Paket gilt für eine Person.

## Stripe und Versand einrichten

1. Einen separaten Stripe-Zahlungslink für 60 € mit fester Menge 1, Währung EUR und ohne Rabattcodes anlegen. Die Linkadresse kommt in `VITE_VOUCHER_STRIPE_CHRISTMAS_INTRO_URL`. Seine eindeutige ID gehört unter `weihnachten-kennenlernen` in das JSON-Objekt `VOUCHER_STRIPE_LINK_IDS`. Den Link spätestens zum Ende des 23.12.2026 (Berliner Zeit) auch bei Stripe deaktivieren. Die Website blendet nur den Kaufbutton aus.
2. Für jeden Gutscheinlink `payment_intent_data.metadata.loslasszen_voucher=true` setzen. Die Stripe-Bestätigungsseite soll auf die E-Mail hinweisen. Bedingungen und Anbieterinformationen vor dem Verkauf prüfen. Für den regulären Verkauf fünf separate Links einrichten und ihre IDs unter den folgenden Schlüsseln ergänzen. `sitzung` 120 €, `kennenlernen` 60 €, `ankommen-und-vertiefen` 270 €, `vertiefung` 500 €, `intensive-begleitung` 960 €. Jede ID darf nur einmal vorkommen.
3. Eine Postgres-Datenbank verbinden und `vouchers/schema.sql` anwenden. `VOUCHER_DATABASE_URL`, `VOUCHER_SITE_ORIGIN`, `RESEND_API_KEY` und `VOUCHER_EMAIL_FROM` serverseitig setzen. Für den Versand eine bestätigte Absenderadresse verwenden. Der E-Mail-Link enthält den Code hinter `#`; die Website sendet ihn nur zur Prüfung an ihre eigene Schnittstelle.
4. Stripe an `/api/voucher-stripe-webhook` anbinden. Ereignisse: `checkout.session.completed`, `checkout.session.async_payment_succeeded` und `charge.refunded`. `STRIPE_SECRET_KEY` und `VOUCHER_STRIPE_WEBHOOK_SECRET` serverseitig setzen. Pro bezahltem Kauf wird höchstens ein Gutschein erzeugt. Fehlgeschlagene E-Mail-Versuche werden in den ersten 23 Stunden mit demselben Versand-Schlüssel wiederholt. Danach muss der Versand geprüft werden, bevor eine E-Mail manuell erneut ausgelöst wird.

## Cal.com und Einlösung

1. Die vorhandene Kennenlern- und die volle Sitzung jeweils als separate Gutschein-Buchungsart anlegen. Texte, Verfügbarkeit, Kalender und Terminregeln übernehmen. Zahlung deaktivieren und das Pflichtfeld „Gutscheincode“ hinzufügen. **Requires confirmation → Always** einstellen. Die regulären Links mit Anzahlung bleiben bestehen.
2. Die beiden bestätigten Links als `VITE_VOUCHER_CAL_INTRO_URL` und `VITE_VOUCHER_CAL_STANDARD_URL` hinterlegen. Die Druckansicht zeigt für Infos und Buchung jeweils einen QR-Code. Beim gemischten Paket gibt es ein Paar pro Sitzungsart.
3. Bei der ersten Anfrage für die Kennenlern-Sitzung die Neukundeneigenschaft prüfen. Nur bei Terminen ohne automatischen Cal.com-Abgleich vor der manuellen Bestätigung den Code, Sitzungsart und Cal.com-Buchungs-ID in der Datenbank registrieren: `SELECT reserve_voucher_session(<Code>, <kennenlernen oder sitzung>, <Buchungs-ID>);`. Nur bei `true` bestätigen. Bei Umbuchung dieselbe Einlösung der neuen Buchungs-ID zuordnen. Bei Absage den Eintrag nur nach den bestätigten Regeln freigeben.

Vor der Freischaltung einen Stripe-Testkauf für Einzelgutschein und Paket durchführen. Zahlung, E-Mail, Datenbank, Abruf, Druck, passende Buchung, Paketgrenzen und Erstattung prüfen. Danach auf Live-Schlüssel und Live-Zahlungslinks wechseln. Keine Anzeigen auf die Seite schalten, bevor der Verkauf durch einen Test von Anfang bis Ende bestätigt ist.

## Weiterführungsbonus bestätigen

Vor dem Einsatz auch bestehende Datenbanken mit `vouchers/schema.sql` aktualisieren. Nur neue Käufe über den zugeordneten Weihnachtslink erhalten die Markierung `christmas_bonus_eligible`. Bestehende Gutscheine bleiben unverändert.

Der Betreiber hinterlegt `VOUCHER_ADMIN_TOKEN` als zufälliges Geheimnis mit mindestens 32 Zeichen auf dem Server. Die folgenden Aufrufe erfolgen über HTTPS an `POST /api/voucher-bonus` mit `Authorization: Bearer <VOUCHER_ADMIN_TOKEN>` und `Content-Type: application/json`. Keine Zugangsdaten im Browser oder in der URL ablegen. Cal.com löst diese Schritte nicht selbst aus.

**Nach der Teilnahme** bestätigt der Betreiber die tatsächliche Kennenlern-Sitzung. Er übernimmt die registrierte Buchungs-ID und die E-Mail-Adresse der teilnehmenden Person aus der Buchung. Die Schlusszeit der Sitzung steht in UTC.

```json
{"action":"attended","bookingId":"intro-123","attendeeEmail":"gast@example.org","attendedAt":"2026-12-28T15:00:00Z"}
```

Der Server erzeugt einen einmaligen Code und versendet ihn über Resend. Er speichert einen Prüfwert der E-Mail-Adresse für den Abgleich. HTTP 204 bestätigt die Annahme durch Resend oder einen bereits verarbeiteten Aufruf. Bei HTTP 503 die Einstellungen und den Versand prüfen. In den ersten 23 Stunden lassen sich dieselben Daten erneut übermitteln. Danach erfordert ein offener Versand eine manuelle Prüfung.

**Bei der Folgebuchung** bucht die Person die reguläre volle Sitzung und antwortet auf die Bonusmail mit Code und Termin. Der Betreiber prüft die Buchungsart, die E-Mail-Adresse und den Erstellungszeitpunkt der Buchung in Cal.com. Er übermittelt die neue Buchungs-ID und diesen Zeitpunkt in UTC. Der Termin selbst darf später stattfinden.

```json
{"action":"redeem","bookingId":"folge-456","attendeeEmail":"gast@example.org","bookedAt":"2027-01-27T18:00:00Z","code":"LLZ20-0123456789ABCDEF"}
```

Die Frist endet mit dem 30. Kalendertag nach der ersten Sitzung in Berlin. HTTP 200 bestätigt einen Gesamtpreis von 100 € inklusive der regulären Anzahlung. Den Restbetrag vor Ort entsprechend verringern. Wiederholungen derselben Anfrage ändern den Gesamtpreis nicht. HTTP 409 bedeutet, dass der Bonus geprüft werden muss. Die Schnittstelle verändert keine Stripe-Zahlung. Bei Absagen und Umbuchungen die Zuordnung vor einer Änderung manuell prüfen.

**Lokaler Test** mit Bun und PGlite 0.5.17 in einem temporären Verzeichnis

```sh
testdir=$(mktemp -d)
npm install --prefix "$testdir" --ignore-scripts @electric-sql/pglite@0.5.17
PGLITE_PATH="$testdir/node_modules/@electric-sql/pglite/dist/index.js" bun test --no-env-file tests/voucher-bonus.test.js
```

Der Test nutzt eine leere Datenbank im Arbeitsspeicher. Er simuliert die Stripe-Zahlung und die Resend-Schnittstelle. Vor Freigabe mit einem Testkauf und realem Testpostfach den gesamten Weg bis zur Folgebuchung prüfen.

## E-Mails: Stand und Vorschau

Nach bestätigter Zahlung sendet der Server über Resend eine Gutschein-Mail an die E-Mail-Adresse aus dem Stripe-Checkout. Die Kaufperson kann den Gutschein-Link weitergeben oder die Gutscheinseite ausdrucken. Es gibt noch keinen separaten Versand an eine beschenkte Person und keinen PDF-Anhang. Cal.com verschickt die eigenen Termin-Mails getrennt davon.

Absender ist standardmäßig `Philipp · loslasszen <jetzt@loslasszen.de>`. Auch `Reply-To` ist `jetzt@loslasszen.de`. Die Mail enthält HTML und eine Textversion. Die lokale Vorschau unter `/gutschein-email-vorschau` verwendet dieselbe Vorlage wie der Versand. Sie ist nur im Entwicklungsmodus erreichbar. Tenor Sans ist die gewünschte Schrift; E-Mail-Programme ohne Unterstützung für Webfonts verwenden Arial. Logo, helle Farben und die Farbwerte für Text und Button folgen der Website. E-Mail-Programme unterstützen den Glas-Effekt der Website nicht zuverlässig.

`loslasszen.de` wurde in Resend mit Region Irland angelegt und am 22.11.2026 verifiziert. Der TXT-Eintrag unter `resend._domainkey` und CNAME-Einträge unter `rsend` und `send` wurden bei Porkbun ergänzt. Der bestehende MX-Eintrag für das Postfach blieb unverändert. Empfang über Resend ist deaktiviert. Einen vorhandenen DMARC-Eintrag weder duplizieren noch abschwächen. Das Logo muss nach Veröffentlichung unter `/email/loslasszen-logo.png` erreichbar sein.

## Testlauf ohne echte Abbuchung

1. Getrennte Testdatenbank und Stripe-Testschlüssel verwenden. Die API-Funktionen müssen laufen: Der reine Vite-Server reicht für Webhook und Gutscheinabruf nicht aus. Lokal ist ein Server für die Vercel-Funktionen nötig, beispielsweise `vercel dev`. Stripe-Ereignisse mit `stripe listen --forward-to localhost:<Port>/api/voucher-stripe-webhook` dorthin weiterleiten. Das dabei ausgegebene Webhook-Secret gehört ausschließlich in die Testkonfiguration.
2. Resend-Domain verifizieren, einen auf Versand beschränkten API-Schlüssel serverseitig hinterlegen und eine Testempfängeradresse festlegen. Echte Resend-Mails werden auch bei einer Stripe-Testzahlung wirklich verschickt. Keine Kundenadresse für diesen Test verwenden.
3. Einen Testkauf für die volle Sitzung durchführen. Im Stripe-Testcheckout die Karte `4242 4242 4242 4242`, ein zukünftiges Ablaufdatum und drei beliebige CVC-Ziffern verwenden. Es findet keine echte Abbuchung statt. Die Mail muss genau einmal eintreffen. Absender, Antworten, Spamordner, Logo, Handyansicht und Inhalt prüfen. Zusätzlich mindestens in den tatsächlich verwendeten E-Mail-Programmen öffnen; eine Browser-Vorschau prüft deren Darstellung nicht.
4. Den Link aus der Mail öffnen. Angebot, Code und Gültigkeit müssen passen. Gutschein weitergeben, Druckansicht und QR-Codes prüfen. Über den passenden Cal.com-Gutscheinlink buchen. Es darf keine zweite Zahlung verlangt werden. Die Einlösung bleibt bis zur Bestätigung manuell zu prüfen.
5. Den Stripe-Webhook erneut zustellen: kein zweiter Gutschein und keine zweite Mail. Fehlgeschlagene und unbezahlte Zahlungen dürfen keinen Gutschein erzeugen. Bei simuliertem Versandfehler muss ein Wiederholungsversuch denselben Code versenden.
6. Mit dem gemischten Paket prüfen: genau eine Kennenlern- und zwei volle Sitzungen erlauben. Eine weitere Einlösung muss scheitern. Eine Testerstattung muss den weiteren Abruf und weitere Einlösungen sperren. Bereits verschickte E-Mails lassen sich nicht zurückholen.

## Frühere Tests im November 2026

Lokal geprüft am 21.11.2026: Produktions-Build und simulierte Tests der fünf Mailvorlagen, HTML-Escaping, Absender, Reply-To, Textversion, signierter Webhook, Versandfehler, identischer Wiederholungsversuch und Vermeidung eines zweiten Versands nach Erfolg. Am 22.11.2026 wurde eine gekennzeichnete Muster-Mail über Resend versendet. Ihr Logo ist für diesen Test eingebettet, und ihr Gutschein ist nicht einlösbar. Ein echter Testkauf mit automatischem Gutscheinversand und Cal.com-Einlösung ist noch offen. Im lokalen `.env` sind Resend-Schlüssel, Stripe-Schlüssel und Gutschein-Datenbank noch nicht gesetzt.

Am 23.11.2026 wurde im Stripe-Testmodus ein gekennzeichnetes Weihnachts-Testprodukt für 99 € mit Payment Link `plink_1UeqjtFKGAOg8GLXXPM7onnq` angelegt. Der Link enthält `payment_intent_data.metadata.loslasszen_voucher=true` und erlaubt keine Aktionscodes. Eine Testkartenzahlung wurde im Stripe-Checkout erfolgreich abgeschlossen; es wurde kein Geld abgebucht. Dieser Testlink ist noch nicht an die lokale Gutschein-Datenbank und den E-Mail-Versand angeschlossen. Er ist kein Live-Zahlungslink. Der End-to-End-Test bleibt offen.

Am 23.11.2026 wurde zusätzlich ein lokaler Test mit isolierter PGlite-Datenbank durchgeführt. Ein simuliertes, signiertes Stripe-Ereignis erzeugte einen Gutschein für eine volle Sitzung. Abruf und Ablehnung eines ungültigen Codes funktionierten. Eine Einlösung wurde akzeptiert; eine zweite Buchung wurde abgelehnt, und das Wiederholen derselben Buchung war idempotent. Die erneute Zustellung des simulierten Zahlungsereignisses erzeugte keinen zweiten Gutschein. Die dabei erzeugte E-Mail wurde separat über Resend an die vereinbarte Testadresse gesendet und als zugestellt bestätigt; der Link öffnete den Gutschein lokal. Das war kein automatischer Versand nach einer echten Stripe-Testzahlung. Der lokale Testserver und seine Daten sind temporär; der Testgutschein gilt nicht für echte Buchungen. Cal.com-Buchung und produktive Datenbank bleiben ungetestet.

## Volle Sitzung mit Weihnachtsgutschein für Bestandskund:innen · Stand 15.12.2026

Der ausgeblendete [Cal.com-Termin](https://cal.com/loslasszen/gutschein-volle-sitzung) hat die ID 8297812. Er nutzt denselben Kalender wie die reguläre Sitzung. Die Zahlung ist ausgeschaltet. Das Pflichtfeld heißt `gutscheincode`. Die Bestätigung erfolgt immer manuell. Offene Anfragen halten keinen Termin frei. Die reguläre Buchung mit 60 € Anzahlung bleibt bestehen.

1. Vor dem Verkauf das Schema aus `vouchers/schema.sql` anwenden. `VITE_VOUCHER_CAL_STANDARD_URL=https://cal.com/loslasszen/gutschein-volle-sitzung`, `VOUCHER_CAL_STANDARD_EVENT_ID=8297812` und die Empfängeradresse `VOUCHER_HOST_EMAIL` einrichten. Standard ist `jetzt@loslasszen.de`.
2. Im Server und im [Webhook des einzelnen Termins](https://app.cal.com/links/1cH3xXnTyrJxacxxGfSXVB?tabName=webhooks) dasselbe zufällige Geheimnis mit mindestens 32 Zeichen als `VOUCHER_CAL_WEBHOOK_SECRET` verwenden. Den Endpunkt erst nach Veröffentlichung verbinden. Ziel ist `https://www.loslasszen.de/api/voucher-cal-webhook`. Version 2021-10-20, Standarddaten, nur „Booking requested“ und „Booking rejected“. Kein Geheimnis in die URL schreiben.
3. Der Server prüft die Signatur der unveränderten Anfrage und die Terminart. Eine gültige Anfrage reserviert genau eine volle Sitzung unter der Cal.com-UID. Resend meldet den Namen, Zeitpunkt und die UID an den Betreiber. Bei der Meldung „Bereits bezahlt“ ist der offene Betrag 0 €. Vor der Freigabe den Termin und die zugehörige Anfrage abgleichen. Ohne positive Prüfung nicht bestätigen. Eine Ablehnung gibt die Reservierung frei. Absagen und Umbuchungen nach Bestätigung manuell prüfen.
4. Eine Testbuchung mit einem Testgutschein durchführen. Eingang der Betreiber-Mail prüfen. Die zweite Nutzung desselben Codes muss scheitern. Die Anfrage ablehnen und die Freigabe prüfen. Eine reguläre Buchung muss weiterhin 60 € Anzahlung verlangen.
5. Für den Verkauf an Bestandskund:innen gelten `VITE_VOUCHER_RETURNING_ENABLED=true` und der Stripe-Preis `VOUCHER_RETURNING_PRICE=price_1UfP7OFKGAOg8GLXIuVEE7Te`. Der Server erstellt über `/api/voucher-checkout` eine eigene Stripe-Zahlungsseite für jeweils einen Gutschein zu 100 € ohne zusätzliche Steuer. Der Stripe-Schlüssel braucht Zugriff auf Checkout Sessions zum Lesen und Erstellen. `VOUCHER_RETURNING_AUDIENCE` begrenzt den Test auf eine konkrete E-Mail-Adresse. Der Wert `public` öffnet den Verkauf für alle. Die Adresse ist keine Anmeldung. Wer sie kennt, kann eine Zahlung für diese Adresse starten.
6. Bis einschließlich 23.12.2026 (Berliner Zeit) sind bis zu fünf Käufe je normalisierter E-Mail-Adresse möglich. Eine offene Zahlung belegt für 31 Minuten einen Platz. Erst wenn Stripe den Ablauf bestätigt, steht der Platz wieder zur Verfügung. Erstattete Käufe bleiben angerechnet. Bereits erstellte Zahlungsseiten können nach dem Verkaufsende noch bis zu 31 Minuten offen sein.
