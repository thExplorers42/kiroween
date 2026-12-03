import { test } from "node:test";
import assert from "node:assert/strict";
import { checkMessage, TRICK_KIND_LABEL, type TrickKind, type TrickVerdict } from "../lib/guard.ts";

function expectResult(name: string, text: string, verdict: TrickVerdict, kind?: TrickKind | null) {
  test(name, () => {
    const r = checkMessage(text);
    assert.equal(r.verdict, verdict, `${JSON.stringify(text)} gave ${JSON.stringify(r)}`);
    if (kind !== undefined) assert.equal(r.kind, kind, `${JSON.stringify(text)} gave ${JSON.stringify(r)}`);
  });
}

// Requirement 1: asks for a code
expectResult("R1 en: share your OTP", "Dear customer, please share your OTP to keep your account active.", "trick", "asks_code");
expectResult("R1 en: tell me the PIN", "Grandma, tell me your ATM PIN, it is for the refund", "trick", "asks_code");
expectResult("R1 en: forward the verification code", "Forward the verification code you just received", "trick", "asks_code");
expectResult("R1 hinglish: apna OTP batayein", "Sir apna OTP batayein warna card band ho jayega", "trick", "asks_code");
expectResult("R1 hinglish: OTP bhejo", "Mataji OTP bhejo abhi", "trick", "asks_code");
expectResult("R1 hi: ओटीपी बताइए", "कृपया अपना ओटीपी बताइए", "trick", "asks_code");
expectResult("R1 es: envíe su código", "Por favor envíe su código de verificación", "trick", "asks_code");
expectResult("R1 es: dime tu clave", "Abuela, dime tu clave del banco", "trick", "asks_code");

// Requirement 2: remote access
expectResult("R2 en: AnyDesk", "Install AnyDesk so our agent can fix your phone", "trick", "remote_access");
expectResult("R2 en: TeamViewer", "Download TeamViewer QuickSupport and tell me the number", "trick", "remote_access");
expectResult("R2 hinglish: rustdesk", "Madam rustdesk download kar lijiye", "trick", "remote_access");
expectResult("R2 hi: एनीडेस्क", "अपने फोन में एनीडेस्क डाउनलोड करें", "trick", "remote_access");
expectResult("R2 es: AnyDesk", "Instale AnyDesk para ayudarle con su cuenta", "trick", "remote_access");

// Requirement 3: bank, KYC, blocked account
expectResult("R3 en: KYC with link", "Your KYC is expired. Update now: http://sbi-kyc.xyz/update", "trick", "bank_kyc");
expectResult("R3 en: account will be blocked", "Your bank account will be blocked today. Complete KYC.", "trick", "bank_kyc");
expectResult("R3 hinglish: KYC band ho jayega", "Aapka KYC update nahi hai, account band ho jayega", "trick", "bank_kyc");
expectResult("R3 hi: खाता बंद हो जाएगा", "आपका बैंक खाता बंद हो जाएगा, केवाईसी तुरंत करें", "trick", "bank_kyc");
expectResult("R3 es: cuenta bloqueada", "Su cuenta bloqueada. Ingrese a https://banco-seguro.top", "trick", "bank_kyc");
expectResult("R3 es: cuenta bloqueada alone", "Aviso: cuenta bloqueada", "trick", "bank_kyc");

// Requirement 4: prize
expectResult("R4 en: lottery with fee", "Congratulations! You won the lottery. Pay a processing fee of Rs 5000 to claim.", "trick", "prize");
expectResult("R4 hinglish: lottery jeeti with fees", "Aapne 25 lakh ki lottery jeeti hai, fees bhejein", "trick", "prize");
expectResult("R4 en: KBC lucky draw with link", "KBC lucky draw winner! Claim at www.kbc-prize.in", "trick", "prize");
expectResult("R4 hi: लॉटरी", "आपने 25 लाख की लॉटरी जीती है, शुल्क जमा करें", "trick", "prize");
expectResult("R4 es: premio", "Ganaste un premio. Pague 50 dólares de tarifa para recibirlo", "trick", "prize");

// Requirement 5: family emergency
expectResult("R5 en: new number and money", "Hi grandma it's me, this is my new number. I need money urgently, don't tell mom", "trick", "family_emergency");
expectResult("R5 en: accident and money", "Your grandson had an accident. Send Rs 20000 for the hospital", "trick", "family_emergency");
expectResult("R5 en: arrested", "Your son was arrested. Transfer $3000 for bail", "trick", "family_emergency");
expectResult("R5 es: abuela soy yo", "Abuela soy yo, cambié de número. Necesito dinero ya", "trick", "family_emergency");
expectResult("R5 hinglish: naya number", "Dadi main hoon, mera naya number hai. Paise bhej do", "trick", "family_emergency");
expectResult("R5 hi: नया नंबर", "दादी मैं बोल रहा हूं, मेरा नया नंबर है। पैसे भेज दो", "trick", "family_emergency");

// Requirement 6: impersonation
expectResult("R6 en: CBI digital arrest", "This is CBI. You are under digital arrest. Pay now or face jail.", "trick", "impersonation");
expectResult("R6 en: Social Security suspended", "Social Security: your number is suspended. Call 1-800-555-0100.", "trick", "impersonation");
expectResult("R6 en: customs duty", "Your parcel is held by customs. Pay duty of Rs 4500.", "trick", "impersonation");
expectResult("R6 hi: पुलिस", "मैं पुलिस से बोल रहा हूं, आपके खिलाफ वारंट है", "trick", "impersonation");
expectResult("R6 es: policía", "Policía Nacional: orden de arresto contra usted. Pague la multa.", "trick", "impersonation");

// Requirement 7: legitimate one-time-code SMS
expectResult("R7 en: plain OTP SMS", "Your OTP for login is 482913. Do not share it with anyone. - HDFC Bank", "careful", null);
expectResult("R7 en: OTP SMS with time limit", "482913 is your verification code. Valid within 10 minutes. Never share this code.", "careful", null);
expectResult("R7 hinglish: OTP kisi ke saath share na karein", "Aapka OTP 771204 hai. Ise kisi ke saath share na karein.", "careful", null);
expectResult("R7 hi: OTP साझा न करें", "आपका ओटीपी 553218 है। इसे किसी के साथ साझा न करें।", "careful", null);
expectResult("R7 es: no lo comparta", "Su código de verificación es 904412. No lo comparta con nadie.", "careful", null);
test("R7 legit OTP SMS carries contains_code and never asks_code", () => {
  const r = checkMessage("Your OTP for login is 482913. Do not share it with anyone.");
  assert.ok(r.signals.includes("contains_code"));
  assert.ok(!r.signals.includes("asks_code"));
  assert.notEqual(r.verdict, "trick");
});

// Requirement 8: weak signals
expectResult("R8 en: link alone", "Look at this https://example.com/photos", "careful", "link");
expectResult("R8 en: urgency alone", "Please call me urgently", "careful", "other");
expectResult("R8 en: delivery notice with link", "Your parcel is waiting. Track it at https://track-my-parcel.info/x", "careful", "link");
expectResult("R8 en: delivery without link", "Your parcel will arrive tomorrow between 2 and 4.", "safe", null);
expectResult("R8 en: bank balance alert without a link", "HDFC Bank: Rs 2,000 debited from A/c XX1234. Avl bal Rs 10,500.", "safe", null);
expectResult("R8 es: nothing odd", "Mañana vamos al mercado a las nueve", "safe", null);
expectResult("R8 empty text", "", "safe", null);

// Requirement 9: her own words
expectResult("R9 en: someone asked for my OTP", "someone called and asked for my OTP", "trick", "asks_code");
expectResult("R9 en: they want my PIN", "A man on the phone wants my pin number", "trick", "asks_code");
expectResult("R9 hi: किसी ने फ़ोन पर OTP माँगा", "किसी ने फ़ोन पर OTP माँगा", "trick", "asks_code");
expectResult("R9 hinglish: kisi ne OTP manga", "kisi ne phone par OTP manga", "trick", "asks_code");
expectResult("R9 es: me pidieron el código", "Alguien me pidió el código del banco por teléfono", "trick", "asks_code");

// Requirement 10: ordinary family texts
expectResult("R10 en: dinner", "Dinner at 8?", "safe", null);
expectResult("R10 hinglish: reached safely", "Maa I reached safely", "safe", null);
expectResult("R10 es: birthday", "Feliz cumpleaños abuela", "safe", null);
expectResult("R10 en: call me when free", "Call me when free", "safe", null);
expectResult("R10 hi: खाना", "माँ, आज खाना खा लिया?", "safe", null);
expectResult("R10 hinglish: paise bhej diye", "Maa maine paise bhej diye hain", "safe", null);
expectResult("R10 en: wifi password is not a scam", "Tell me the wifi password when you can", "safe", null);
expectResult("R10 en: real son says it's me", "Maa it's me, my phone died. Call you tonight.", "safe", null);

// Bank warns about scams: never a trick
expectResult("R7 en: bank warning never asks for OTP", "SBI never asks for your OTP or PIN. Do not share them.", "safe", null);
expectResult("R7 es: banco nunca pide", "Su banco nunca le pedirá su código ni su clave.", "safe", null);

// Output shape
test("R1 signals come back in a stable order without duplicates", () => {
  const r = checkMessage("Share your OTP urgently, your bank account will be blocked: http://x.top");
  assert.deepEqual(r.signals, [...new Set(r.signals)]);
  for (const s of ["asks_code", "urgency", "threat", "link", "bank"] as const) assert.ok(r.signals.includes(s), s);
});
test("every kind has a short label", () => {
  const kinds: TrickKind[] = ["asks_code", "bank_kyc", "prize", "family_emergency", "remote_access", "payment", "impersonation", "link", "other"];
  for (const k of kinds) assert.ok(TRICK_KIND_LABEL[k].length > 0 && TRICK_KIND_LABEL[k].length < 60);
  assert.equal(TRICK_KIND_LABEL.asks_code, "Asked for her OTP or PIN");
});
test("non-string input is safe", () => {
  assert.equal(checkMessage(undefined as unknown as string).verdict, "safe");
});
