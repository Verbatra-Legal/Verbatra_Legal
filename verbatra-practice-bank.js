/* Verbatra redlining practice: the contract builder. Every attempt is a new contract (Arnav, 31 Dec 2026: "never repeat").
   It starts from the four base contracts in verbatra-practice-exercises.js and, from a seed, chooses:
   - which clauses are risky and which are fair, and which version of each risk appears
   - what is missing from the draft
   - the parties, industry, city, amounts and periods (SWAP / SCENES), changed everywhere at once
   next(type, seen) returns a seed whose contract this learner has not had, avoiding recent risks. Same seed = same contract.
   To add variety: add a risk with alt(...), a scene, or a missing item, then run node _qa/qc_practice.js.
   Law cited here (checked 31 Dec 2026): Indian Contract Act 1872 ss.27, 28, 74; MSMED Act 2006 s.15. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var BASE = node ? require('./verbatra-practice-exercises.js') : root.VBExercises;
  var N = 'nda-recipient-01', M = 'msa-customer-01', E = 'employment-employee-01', C = 'consultancy-consultant-01';
  var BANK = {};
  Object.keys(BASE).forEach(function (t) { BANK[t] = { risks: {}, fair: {}, missing: [], scenes: [], swap: [], pick: 7, drop: {} }; });

  function alt(t, id, o) {   // another risky version of a clause; anything left out comes from the base risk
    var c = BASE[t].clauses.filter(function (x) { return x.id === id; })[0], b = c.issue || {};
    (BANK[t].risks[id] = BANK[t].risks[id] || []).push({ text: o.text, title: o.title, issue: {
      severity: o.severity || b.severity || 'high', risk: o.risk, strike: o.strike || b.strike || { credit: 0.2, note: 'The contract still needs this clause. Fix it instead of deleting it.' },
      checks: o.checks, why: (o.why || []).concat(b.why || []), model: o.model !== undefined ? o.model : (c.issue ? b.model : c.text), modelComment: o.say } });
  }
  function base(t, id, i) { return BASE[t].clauses.filter(function (x) { return x.id === id; })[0].issue.checks[i]; }
  function chk(label, w, o) { o.label = label; o.w = w; return o; }

  /* ================= NDA, for the Recipient ================= */
  alt(N, 'def', { text: '"Confidential Information" means everything the Recipient sees, hears or learns about the Discloser in any way, and all of it is presumed to be confidential unless the Recipient proves otherwise.',
    risk: 'Everything is confidential by default, and the Recipient carries the burden of proving that it is not.',
    checks: [base(N, 'def', 0), chk('The presumption against the Recipient is gone', 1, { absent: [/presum/i, /proves? otherwise/i] })],
    model: '"Confidential Information" means information about the Discloser that is given to the Recipient for the Purpose and that is marked as confidential or that a reasonable person would understand to be confidential.',
    say: 'A presumption that everything is confidential is too broad and puts the burden of proof on us. We propose the usual test: marked as confidential, or reasonably understood to be.', why: [/burden|presum|prove/i] });
  alt(N, 'use', { text: 'The Recipient shall use the Confidential Information only for the Purpose. Only the one individual named by the Recipient in writing may see it, and the Recipient shall not share it with any other employee or adviser.',
    risk: 'One person cannot evaluate a project alone. If that person is on leave, the work stops.',
    checks: [chk('Its own people and advisers can receive the information', 2, { absent: [/only the one individual/i, /not share it with any other/i], present: [/(?:may|except|other than|save|permitted|entitled|unless|apart from)[^.]{0,140}(?:employees|representatives|personnel|advis[eo]rs|directors|officers|staff|analysts|team)/i] }), base(N, 'use', 1), base(N, 'use', 2)],
    model: 'The Recipient shall use the Confidential Information only for the Purpose. It may share it with its directors, employees and advisers who need to know it for the Purpose and who are bound by similar confidentiality obligations.',
    say: 'One named person cannot carry out the evaluation. We propose need-to-know access for our team and advisers, who are bound by similar duties.' });
  alt(N, 'return', { text: 'On request, the Recipient shall immediately delete all Confidential Information from every system, including archives and disaster-recovery backups, shall keep no copy for any reason, and shall let the Discloser inspect its systems to confirm this.',
    risk: "Backups cannot be deleted on demand, some records must be kept by law, and an inspection would expose other clients' data.",
    checks: [chk('Backups are carved out', 2, { strip: [/including archives and disaster-recovery back-?\s?ups/], present: base(N, 'return', 0).present }), chk('Copies the law requires can be kept', 2, { present: base(N, 'return', 1).present, absent: [/no copy for any reason/i] }), chk('A workable deadline replaces "immediately"', 1, { absent: [/immediately/i] }), chk('No inspection of its systems', 1, { absent: [/inspect its systems/i] })],
    model: "Within thirty (30) days of the Discloser's request, the Recipient shall delete all Confidential Information, except backups kept in the ordinary course and any copy that the law requires it to keep, and shall confirm this in writing.",
    say: 'Backups cannot be deleted on demand and some records must be kept by law. We propose 30 days, these two exceptions, and a written confirmation instead of a system inspection.', why: [/inspect|audit/i] });
  alt(N, 'ip', { text: 'The Recipient grants the Discloser a permanent, free and exclusive licence to use any idea, model or method that the Recipient applies while considering the Purpose.',
    risk: 'An exclusive licence would stop the Recipient from using its own methods for anyone else, in return for nothing.',
    checks: [chk('The licence to the Discloser is removed', 3, { absent: [/grants? the discloser/i, /exclusive licen[cs]e/i] }), chk('It is clear that no rights are given', 1, { present: [/no (?:licen[cs]e|right|transfer|assignment)/i, /nothing in this (?:agreement|clause)/i, /recipient[^.]{0,60}(?:retain|\bowns?\b|keep)/i, /each party[^.]{0,40}(?:retain|own|keep)/i] })],
    model: 'Nothing in this Agreement gives either party a licence or other right in the ideas, models or methods of the other party.',
    say: 'An NDA should not carry a licence. These methods are our own work and we use them for other clients. We propose the usual statement that no rights are given.', why: [/licen[cs]e/i] });
  alt(N, 'compete', { text: "While this Agreement is in force and for five (5) years after it ends, the Recipient shall obtain the Discloser's written approval before it accepts work from any other company in the same industry.",
    risk: "The Discloser would control the Recipient's order book. An approval right over other clients is a non-compete in softer words, and section 27 of the Indian Contract Act makes restraints of trade void.",
    checks: [chk('The Recipient can accept other work without approval', 1, { absent: [/approv|consent|permission/i, /before it accepts/i] })], model: '',
    say: 'We cannot ask for approval before serving other clients. It is a restraint of trade under section 27 of the Indian Contract Act, and your information is already protected by the confidentiality clauses. Please accept the deletion.', why: [/approv|permission/i] });
  alt(N, 'indemnity', { title: 'Payment on breach', text: 'If the Recipient breaches this Agreement in any way, it shall pay the Discloser INR 5 crore as a penalty for each breach, in addition to all other losses, without proof of loss.',
    risk: 'A misdirected email would cost INR 5 crore. Section 74 of the Indian Contract Act limits recovery to reasonable compensation, but the threat still gives the Discloser leverage.',
    checks: [chk('The fixed penalty is removed', 2, { absent: [/penalt/i, /5 crore/i] }), chk('Only real loss is payable', 1, { strip: [/without proof of loss/], present: [/(?:actual|proven|proved|direct|reasonable)[^.]{0,60}(?:loss|damage|compensation)/i] }), chk('Liability has a cap', 2, { present: base(N, 'indemnity', 2).present, absent: [/unlimited|penalt/i] })],
    model: 'If the Recipient breaches this Agreement, it shall compensate the Discloser for proven direct loss caused by that breach, up to a total of INR 50,00,000.',
    say: 'A fixed penalty without proof of loss is out of proportion, and section 74 of the Indian Contract Act allows only reasonable compensation. We accept proven direct loss, capped at INR 50 lakh.', why: [/penalt|section 74|proof|proportion/i] });
  alt(N, 'term', { text: "The Recipient's duties under this Agreement continue for ten (10) years after the last disclosure of Confidential Information and renew automatically for further periods of ten (10) years.",
    risk: 'Automatic renewal turns ten years into forever, and the clock restarts with every email.',
    checks: [chk('Automatic renewal is removed', 1, { absent: [/renew/i] }), base(N, 'term', 1)],
    model: "The Recipient's duties under this Agreement continue for three (3) years from its date, except for trade secrets, which stay protected for as long as they remain trade secrets.",
    say: 'Ten years with automatic renewal is a perpetual duty. We propose a fixed period of 3 years, with trade secrets protected for as long as they qualify.', why: [/renew/i] });
  alt(N, 'amend', { text: 'The Discloser may, without asking the Recipient, add new terms to this Agreement by publishing them on its website, and they bind the Recipient from the date of publication.',
    risk: 'The Recipient would be bound by terms it has never seen.',
    checks: [chk('The Discloser cannot add terms alone', 2, { absent: [/without asking/i, /publish/i, /website/i] }), base(N, 'amend', 1)],
    say: 'We cannot be bound by terms on a website that we have not agreed. We propose the standard position: changes in writing, signed by both parties.', why: [/website|publish|agreed/i] });
  alt(N, 'care', { text: 'The Recipient guarantees that no unauthorised person will ever access the Confidential Information, and is liable for any access however it happens.',
    risk: 'No company can guarantee perfect security. The Recipient would be liable even for a hack it could not prevent.', strike: { credit: 0, note: 'Some duty of care is needed. Set it at a reasonable level.' },
    checks: [chk('The absolute guarantee is removed', 1, { absent: [/guarantee/i, /however it happens/i] }), chk('The duty is reasonable care', 2, { present: [/reasonabl[ey]? (?:care|steps|measures|precautions|security|efforts)|same (?:care|degree)/i] })],
    say: 'We cannot guarantee that no breach will ever happen. We propose the usual standard: the same care as for our own information, and at least reasonable care.', why: [/guarantee|absolute|perfect/i, /reasonable|standard/i] });
  alt(N, 'legal', { text: 'If a court or regulator orders the Recipient to disclose Confidential Information, the Recipient shall refuse until the Discloser gives its written consent.',
    risk: 'This would require the Recipient to disobey a court.',
    checks: [chk('The duty to refuse is removed', 2, { absent: [/refuse/i, /until the discloser/i] }), chk('Disclosure required by law is allowed', 2, { present: [/may (?:do so|disclose|comply|make)|permitted|allowed|not (?:be )?a breach|entitled|can (?:disclose|comply)/i] }), chk('The Discloser is told first where possible', 1, { present: [/notice|notif|\binform(?:s|ed|ing)?\b|\btell/i] })],
    say: 'We must comply with a court or regulator. We propose to give you prompt notice where the law allows, and to disclose only what is required.', why: [/court|regulator|law|comply|legal/i] });
  alt(N, 'injunction', { text: 'The Recipient agrees that any suspected breach is enough for an injunction against it, and gives up its right to oppose one in court.',
    risk: 'The Recipient would lose its defence before any case begins.',
    checks: [chk('The Recipient keeps its right to defend itself', 2, { absent: [/gives? up|waive/i] }), chk('Suspicion alone is not enough', 1, { absent: [/suspected/i] })],
    say: 'You may ask a court for an injunction, but we cannot give up our right to be heard. We propose the usual wording, which leaves the decision to the court.', why: [/right to|defen[cd]|oppose|heard|court/i, /suspect/i] });
  alt(N, 'law', { text: 'This Agreement is governed by the laws of Delaware, and the courts at New York shall have exclusive jurisdiction.',
    risk: 'The brief accepts Indian law and Mumbai courts. A dispute in New York would cost more than the project is worth.', strike: { credit: 0.3, note: 'With no clause, the law and the court become a separate dispute. State them.' },
    checks: [chk('Indian law applies', 1, { present: [/laws? of india|indian law/i], absent: [/delaware/i] }), chk('An Indian court or seat replaces New York', 1, { lit: ['Mumbai'], absent: [/new york/i] })],
    say: 'Both parties are in India, so foreign law and a foreign court would only add cost. We propose Indian law and the courts at Mumbai.', why: [/india|foreign|cost|travel|local|both parties/i] });
  BANK[N].fair = { def: 'The marking or reasonableness test keeps the definition fair.', use: 'Need-to-know access for people under similar duties is exactly what the Recipient needs.', return: 'The deadline is workable, and backups and legal copies are carved out.', ip: 'The Recipient keeps its own work and the Discloser keeps its information.', indemnity: 'Direct loss, caused by the Recipient, with a cap that matches the brief.', term: 'Three years, with trade secrets protected for longer, is what the client accepted.', amend: 'Both sides must sign any change.' };
  BANK[N].missing = [
    { from: 'exclusions', showWhenNot: { title: 'Exclusions', clean: 'The four usual exclusions are all here.' } },
    { slot: 'legal', issue: { id: 'legalgap', title: 'Missing: disclosure required by law', severity: 'high', alsoIn: ['use'], juniorHint: 'The draft does not say what happens if a court or regulator asks for the information. Add it here.',
      risk: 'If a court or regulator demands the information, the Recipient must break either the law or the NDA.', gate: [/may|permitted|allowed|not (?:be )?a breach|entitled|\bcan\b|does not (?:apply|prevent)/i], gateNote: 'Your wording mentions this but does not clearly allow the disclosure.',
      checks: [chk('Disclosure required by law, a court or a regulator is allowed', 2, { present: [/(?:required|ordered|compelled|requires|orders)[^.]{0,80}(?:law|court|regulator|authorit)|(?:law|court|regulator|authorit)[^.]{0,80}(?:require|order|compel)/i] }), chk('The Discloser is told where possible', 1, { present: [/notice|notif|\binform(?:s|ed|ing)?\b|\btell/i] })],
      why: [/court|regulator|law|legal/i, /missing|silent|does not/i], model: 'If the Recipient is required by law or by a court or regulator to disclose Confidential Information, it may do so, provided that it gives the Discloser prompt written notice where the law allows and discloses only what is required.',
      modelComment: 'The draft does not deal with disclosure required by law. We have added the usual clause, with notice to you where the law allows.' } },
    { slot: 'term', issue: { id: 'termgap', title: 'Missing: how long it lasts', severity: 'high', alsoIn: ['amend'], juniorHint: 'The brief gives a time limit, but the draft has none. Add it here.',
      risk: 'With no end date, the Discloser can argue that the duties last forever.', gate: [/./], gateNote: '',
      checks: [chk('A fixed period of 3 years or less', 2, { maxYears: 3, halfYears: 5 }), chk("It covers the Recipient's duties", 1, { present: [/obligation|dut(?:y|ies)|agreement|confidential/i] })],
      why: [/term|period|end date|how long|year/i, /missing|silent|does not|forever/i], model: "This Agreement starts on its date and the Recipient's obligations under it shall continue for three (3) years, except for trade secrets, which stay protected for as long as they remain trade secrets.",
      modelComment: 'The draft has no end date. We have added a period of 3 years, with trade secrets protected for as long as they qualify.' } }];
  BANK[N].swap = [[['INR 50 lakh', 'INR 50,00,000'], ['INR 25 lakh', 'INR 25,00,000'], ['INR 75 lakh', 'INR 75,00,000'], ['INR 1 crore', 'INR 1,00,00,000']],
    [['Mumbai'], ['Pune'], ['Delhi'], ['Hyderabad'], ['Chennai'], ['Kolkata']],
    [['five (5) years', 'five years'], ['four (4) years', 'four years'], ['six (6) years', 'six years']],
    [['twenty-four (24) hours', '24 hours', 'in a day'], ['forty-eight (48) hours', '48 hours', 'in two days'], ['twelve (12) hours', '12 hours', 'in half a day']],
    [['INR 5 crore', '5 crore'], ['INR 2 crore', '2 crore'], ['INR 3 crore', '3 crore']]];
  BANK[N].keys = ['Retail', 'Forecasting', 'Retail analytics', 'retail demand forecasting', 'retailers', 'sales data', 'Sales data', 'analysts'];
  BANK[N].names = [['Bluemarket', 'Retail', 'Limited'], ['Tarang', 'Forecasting', 'Private Limited']];
  BANK[N].scenes = [['Retail', 'Forecasting', 'Retail analytics', 'retail demand forecasting', 'retailers', 'sales data', 'Sales data', 'analysts'],
    ['Hospitals', 'Diagnostics', 'Healthcare', 'software that reads medical scans', 'hospitals', 'scan data', 'Scan data', 'engineers'],
    ['Logistics', 'Robotics', 'Logistics', 'warehouse automation', 'logistics companies', 'shipment data', 'Shipment data', 'engineers'],
    ['Finance', 'Analytics', 'Financial services', 'credit-risk scoring', 'lenders', 'loan data', 'Loan data', 'analysts'],
    ['Motors', 'Materials', 'Automotive', 'battery testing', 'car makers', 'test data', 'Test data', 'engineers'],
    ['Foods', 'Packaging', 'Food and beverage', 'sustainable packaging', 'food brands', 'packaging data', 'Packaging data', 'designers'],
    ['Energy', 'Systems', 'Renewable energy', 'solar plant monitoring', 'energy companies', 'plant data', 'Plant data', 'engineers'],
    ['Studios', 'Software', 'Media and entertainment', 'audience measurement', 'media companies', 'viewer data', 'Viewer data', 'analysts'],
    ['Insurance', 'Imaging', 'Insurance', 'claims photo checks', 'insurers', 'claims data', 'Claims data', 'engineers'],
    ['Textiles', 'Sourcing', 'Textiles', 'fabric demand planning', 'garment makers', 'order data', 'Order data', 'analysts']];

  /* ================= MSA, for the Customer ================= */
  alt(M, 'price', { text: 'The Provider may review its fees every three (3) months, and the Customer shall pay the revised fees set by the Provider at its sole discretion.',
    risk: 'Four price reviews a year, with no limit and no say for the Customer.',
    checks: [chk('Any increase is capped or needs agreement', 2, { present: base(M, 'price', 0).present, absent: [/sole discretion/i] }), chk('Reviews are not every quarter', 1, { absent: [/every three|three \(3\) months|quarter/i] }), base(M, 'price', 2)],
    say: 'We cannot budget with a price review every quarter at your discretion. We propose one increase a year, capped at 5%, with 60 days of written notice.', why: [/discretion|quarter|review/i] });
  alt(M, 'ip', { text: 'The Customer receives a licence to use the software created for it, which ends when this Agreement ends. All other rights, including the source code, stay with the Provider.',
    risk: 'The Customer pays to build the software and loses it on the day the contract ends.',
    checks: [chk('The Customer owns the custom work', 3, { present: base(M, 'ip', 0).present, absent: [/which ends when this agreement ends/i] }), base(M, 'ip', 1)],
    say: 'We are paying for custom software and need to own it, not rent it. Your existing tools stay yours, with a licence for us to use them.', why: [/rent|lose|licen[cs]e/i] });
  alt(M, 'suspend', { text: 'If the parties disagree about any invoice or service, the Provider may stop all services until the Customer pays in full.',
    risk: 'Any disagreement becomes a shutdown. The Customer would have to pay first and argue later.',
    checks: [base(M, 'suspend', 0), chk('Only for undisputed overdue sums or a real, serious breach', 2, { present: base(M, 'suspend', 1).present, absent: [/if the parties disagree/i] })],
    say: 'A disagreement should not stop the business. We accept suspension for overdue undisputed invoices after 15 days of written notice.' });
  alt(M, 'data', { text: "The Customer gives the Provider a permanent right to combine the Customer's data, including personal data of its customers, with other clients' data and to sell reports based on it.",
    risk: "The Provider would sell what the Customer's own customers shared in trust, and the Customer would answer for it.",
    checks: [chk('Data is used only to provide the services', 3, { present: base(M, 'data', 0).present, absent: [/permanent right/i, /sell reports/i, /combine the customer/i] }), chk('Data is returned or deleted at the end', 1, { present: [/return|delet|destroy|eras/i] }), base(M, 'data', 2)],
    say: "This is our customers' personal data and we are responsible for it. It may be used only to run the service, must be kept secure, and must be returned or deleted at the end.", why: [/sell|trust/i] });
  alt(M, 'warranty', { text: 'The Provider does not promise that the software will be free from defects, and any correction shall be charged as new work.',
    risk: "The Customer would pay a second time to fix the Provider's own mistakes.",
    checks: [chk('The refusal to promise quality is removed', 1, { absent: [/does not promise/i] }), chk('The Provider promises a standard of work', 2, { strip: [/does not promise that the software will be free from defects/], present: base(M, 'warranty', 1).present }), chk('Defects are fixed at no cost', 1, { absent: [/charged as new work/i], present: base(M, 'warranty', 2).present })],
    say: "We should not pay again to fix defects in the Provider's work. We propose the usual standard of reasonable skill and care, and free correction of defects for 90 days." });
  alt(M, 'liability', { text: 'The Provider is not liable to the Customer for any loss of any kind arising from this Agreement, including loss caused by its own negligence or breach.',
    risk: 'A contract the Provider can break at no cost is not much of a contract.',
    checks: [chk('The Provider accepts liability of at least 12 months of fees', 2, { present: base(M, 'liability', 0).present, absent: [/not liable to the customer for any loss/i] }), chk('Confidentiality, data and deliberate wrongdoing sit outside the cap', 2, { present: base(M, 'liability', 1).present })],
    say: 'The Provider must be responsible for its own breach. We accept a cap of 12 months of fees, but confidentiality, data loss and deliberate wrongdoing must sit outside it.', why: [/own (?:breach|negligence)|responsib/i] });
  alt(M, 'renewal', { text: 'This Agreement continues for five (5) years. The Customer can stop it from renewing for another five (5) years only by registered post received in the last week of the third year.',
    risk: 'The exit window is one week, two years before the end. Almost everyone would miss it.',
    checks: [base(M, 'renewal', 0), chk('The one-week exit window is gone', 1, { absent: [/registered post/i, /last week/i] })],
    say: 'A one-week window two years before the end is too easy to miss. We propose one-year renewals agreed in writing.', why: [/window|miss/i] });
  alt(M, 'termination', { text: 'The Customer may terminate this Agreement only by paying all fees for the rest of the term in advance. The Provider may terminate at any time by email.',
    risk: 'Leaving costs as much as staying, while the Provider can go with one email.',
    checks: [chk('The Customer can leave without paying for the whole term', 2, { absent: [/rest of the term/i, /in advance/i], present: base(M, 'termination', 0).present }), base(M, 'termination', 1), chk('The Provider must give a workable notice period', 1, { absent: [/at any time by email/i] })],
    say: 'Paying for the whole term is not a right to leave. We propose mutual termination for unremedied material breach, and an exit for us on 60 days of notice.', why: [/whole term|rest of the term/i] });
  alt(M, 'fees', { text: 'The Customer shall pay each invoice within five (5) days, whether or not it disputes it, and shall pay interest of 4% per month on any late amount.',
    risk: 'Wrong invoices must be paid too, and 4% a month is 48% a year.', strike: { credit: 0, note: 'A services contract needs a payment clause. Fix the terms.' },
    checks: [chk('At least 21 days to pay', 1, { present: [/(?:twenty-one|\b21\b|thirty|\b30\b|forty-five|\b45\b|sixty|\b60\b)[^.]{0,8}days/i] }), chk('Disputed amounts can be held back', 2, { strip: [/whether or not it disputes it/], present: [/undisputed|not (?:been )?(?:in )?disputed?|good faith|genuinely/i] }), chk('Interest of 4% a month is removed or reduced', 1, { absent: [/4% per month/i] })],
    say: 'We need time to check invoices and the right to hold back amounts in dispute. We propose payment of undisputed invoices within 30 days, without the 4% monthly interest.', why: [/disput|check|wrong/i, /interest|4%/i, /30|time|days/i] });
  alt(M, 'subcontract', { text: 'The Provider may pass any part of the services to any third party without telling the Customer, and is not responsible for what that third party does.',
    risk: 'The Customer would not know who has its data, and nobody would be responsible when something goes wrong.',
    checks: [chk("The Customer's consent is needed", 1, { present: [/consent|approv|agree(?:s|d) in writing/i], absent: [/without telling/i] }), chk('The Provider stays responsible', 2, { present: [/responsible|liable/i], absent: [/not (?:responsible|liable)/i] })],
    say: 'We chose the Provider for its team. Subcontractors need our prior consent, and the Provider must stay responsible for their work.', why: [/responsib|liable|who/i, /consent|know|chose/i] });
  alt(M, 'confidential', { text: "The Customer shall keep the Provider's information secret. The Provider has no duty to keep the Customer's information secret.",
    risk: "Only one side is protected, and it is not the client.",
    checks: [chk('The Provider has the same duty', 2, { present: [/(?:each|both|either|neither) part/i, /provider shall[^.]{0,90}(?:secret|confiden|protect)/i, /mutual/i], absent: [/no duty/i] })],
    say: 'Confidentiality must work both ways, since the Provider will see our data and plans. We propose the same duty for each party.', why: [/both|mutual|same|each|one[- ]sided/i] });
  alt(M, 'force', { text: 'The Provider is not liable for any delay caused by staff shortage, supplier problems or any other reason, and the Customer shall keep paying during the delay.',
    risk: 'Every delay is excused, including the ones the Provider causes, and the bills keep coming.',
    checks: [chk('Only events outside reasonable control count', 2, { present: [/(?:beyond|outside)[^.]{0,40}control/i], absent: [/any other reason/i, /staff shortage/i] }), chk('It works for both parties', 1, { present: [/neither party|either party|both parties|each party|a party/i] }), chk('No payment for services not received', 1, { absent: [/keep paying/i] })],
    say: "Staff and supplier problems are the Provider's own risk. We propose the usual clause: events outside reasonable control, for both parties, with a duty to limit the effect.", why: [/control|own (?:risk|problem)|staff|supplier/i, /both|mutual/i, /pay/i] });
  alt(M, 'law', { text: 'This Agreement is governed by the laws of Singapore, and the courts at Singapore shall have exclusive jurisdiction.',
    risk: 'The brief accepts Indian law and Bengaluru courts. Two Indian companies gain nothing from a foreign court.', strike: { credit: 0.3, note: 'With no clause, the law and the court become a separate dispute. State them.' },
    checks: [chk('Indian law applies', 1, { present: [/laws? of india|indian law/i], absent: [/laws of singapore/i] }), chk('The agreed Indian court replaces Singapore', 1, { lit: ['Bengaluru'], absent: [/singapore/i] })],
    say: 'Both parties are in India, so a foreign court would only add cost. We propose Indian law and the courts at Bengaluru.', why: [/india|foreign|cost|travel|local|both parties/i] });
  BANK[M].fair = { price: 'Once a year, capped as the brief allows, with notice.', ip: 'The Customer owns what it pays for and can use the tools underneath.', suspend: 'Notice, time to pay, and only for undisputed sums.', data: 'Use is limited to the service, with security and return at the end.', warranty: 'A real standard of work and a period for fixing defects.', liability: 'A cap of 12 months of fees with the right exceptions, as the brief asks.', renewal: 'No automatic renewal, and any extension needs both sides.', termination: 'Both sides can leave for breach, and the Customer has its own exit.' };
  BANK[M].missing = [
    { from: 'exit', showWhenNot: { title: 'Help on exit', clean: 'This gives the client the handover help it asked for.' } },
    { slot: 'confidential', issue: { id: 'confgap', title: 'Missing: confidentiality', severity: 'high', alsoIn: ['data'], need: 2, juniorHint: 'The Provider will see the plans and prices of your client, but nothing in the draft keeps them secret. Add it here.',
      risk: "The Provider will see the Customer's plans, prices and systems, with no duty to keep them secret.", gate: [/\bshall\b|\bwill\b|\bmust\b|agrees? to/i], gateNote: 'Your wording mentions confidentiality but creates no duty.',
      checks: [chk('Information must be kept secret', 2, { present: [/confidential|secret/i] }), chk('Both parties, or at least the Provider, are bound', 1, { present: [/(?:each|both|either|neither) part|provider/i] }), chk('Use is limited to this Agreement', 1, { present: [/(?:only|solely|not use)[^.]{0,80}(?:agreement|services|purpose|project)/i] })],
      why: [/confidential|secret|plans|prices/i, /missing|silent|does not|no duty/i], model: "Each party shall keep the other party's confidential information secret, use it only for this Agreement, and share it only with people who need it and are bound to protect it.",
      modelComment: 'The draft has no confidentiality clause, although the Provider will see our plans, prices and systems. We have added a mutual one.' } },
    { brief: 'If the software stops working, we need a response within 4 hours and a fix within 1 day.', issue: { id: 'slagap', title: 'Missing: support response times', severity: 'high', need: 2, alsoIn: ['warranty', 'services'], juniorHint: 'The brief asks for support times, but the draft has none. Add them here.',
      risk: 'Without a response time, "support" can mean next week.', gate: [/\bshall\b|\bwill\b|\bmust\b|agrees? to/i], gateNote: 'Your wording mentions support times but does not oblige the Provider to meet them.',
      checks: [chk('A response within 4 hours', 2, { present: [/(?:\bfour\b|\b4\b)[^.]{0,8}hours?/i] }), chk('A fix within 1 day', 2, { present: [/(?:fix|restor|resolv|repair|correct|remed|working)[^.]{0,80}(?:one|\b1\b|24|twenty-four)[^.]{0,8}(?:day|hour)|(?:one|\b1\b|24|twenty-four)[^.]{0,8}(?:day|hour)[^.]{0,60}(?:fix|restor|resolv|repair|correct|remed)/i] }), chk('Something happens if it is late', 1, { present: [/credit|refund|reduc|deduct|terminat/i] })],
      why: [/respon|support|time|down|stop/i, /missing|silent|does not|business/i], model: 'If the software stops working, the Provider shall respond within four (4) hours and fix the problem within one (1) day. For each further day, the Provider shall give the Customer a credit of 5% of the monthly fee.',
      modelComment: 'The draft promises support but gives no times. Our business depends on this software, so we have added a 4-hour response, a 1-day fix and a credit for delay.' } }];
  BANK[M].swap = [[['Bengaluru'], ['Pune'], ['Hyderabad'], ['Chennai'], ['Gurugram'], ['Ahmedabad']],
    [['up to 5%', 'more than 5%', 'at 5%'], ['up to 4%', 'more than 4%', 'at 4%'], ['up to 6%', 'more than 6%', 'at 6%'], ['up to 8%', 'more than 8%', 'at 8%']],
    [['one hundred and eighty (180) days', '180 days', 'six months early'], ['one hundred and fifty (150) days', '150 days', 'five months early']]];
  BANK[M].names = [['Ostravel', 'Systems', 'Private Limited'], ['Kelvora', 'Foods', 'Private Limited']];
  BANK[M].keys = ['Systems', 'Foods', 'Software for a food business', 'order management software', 'orders', 'Orders'];
  BANK[M].scenes = [['Systems', 'Foods', 'Software for a food business', 'order management software', 'orders', 'Orders'],
    ['Digital', 'Hospitals', 'Software for a hospital group', 'appointment booking software', 'appointments', 'Appointments'],
    ['Cloud', 'Travels', 'Software for a travel company', 'ticket booking software', 'bookings', 'Bookings'],
    ['Labs', 'Academy', 'Software for a school group', 'admissions software', 'admissions', 'Admissions'],
    ['Infotech', 'Pharmacy', 'Software for a pharmacy chain', 'stock control software', 'deliveries', 'Deliveries'],
    ['Apps', 'Interiors', 'Software for a furniture brand', 'online store software', 'sales', 'Sales'],
    ['Technologies', 'Couriers', 'Software for a courier company', 'shipment tracking software', 'shipments', 'Shipments'],
    ['Software', 'Fitness', 'Software for a gym chain', 'membership software', 'memberships', 'Memberships'],
    ['Networks', 'Hotels', 'Software for a hotel group', 'room reservation software', 'reservations', 'Reservations'],
    ['Solutions', 'Motors', 'Software for a car dealer', 'service booking software', 'bookings', 'Bookings']];

  /* ================= Employment, for the Employee ================= */
  alt(E, 'changes', { text: "The Company may reduce the Employee's salary by up to 30% in any month in which it considers that business is slow.",
    risk: "The Company's business risk moves to her bank account, on the Company's own opinion.",
    checks: [chk('Any change needs her agreement', 3, { present: base(E, 'changes', 0).present, absent: [/considers that business is slow/i] }), chk('It must be in writing', 1, { present: [/writ|sign/i] })],
    model: "The Company may change the Employee's salary only with her written consent.", say: 'The salary was the basis of the offer. A cut whenever the Company considers business slow is one-sided, so any change should need written consent.', why: [/business risk|cut|reduc|opinion/i] });
  alt(E, 'notice', { text: "After probation, the Company may end the employment on seven (7) days' notice. If the Employee resigns, she shall give six (6) months' notice and repay half of the salary earned in that year.",
    risk: 'A week for them, half a year for her, and she must pay to leave.',
    checks: [chk('Notice is equal, or at least a month from the Company', 2, { present: [/(?:either|each|both) part(?:y|ies)[^.]{0,100}notice/i, /same (?:period of )?notice|equal notice/i, /company[^.]{0,60}(?:\bone\b|\btwo\b|\bthree\b|\b30\b|\b60\b|\b90\b)[^.]{0,12}(?:month|day)/i], absent: [/seven \(7\)/i] }), chk('Her notice is 3 months or less', 1, { maxYears: 0.25, halfYears: 0.34 }), chk('She does not repay salary she earned', 2, { absent: [/repay/i] })],
    say: 'Notice should be equal, and salary already earned cannot be paid back. We propose two months for both sides, with an exception for serious misconduct.', why: [/repay|earned/i] });
  alt(E, 'bond', { title: 'Original documents', text: "The Company shall keep the Employee's original degree certificates until she completes three (3) years of service, and may refuse to return them if she leaves earlier.",
    risk: 'Her certificates are her own property. Holding them is pressure to stay, not a security measure.', strike: { credit: 1, note: 'Correct. The Company can check the originals and keep copies without any clause like this.' },
    checks: [chk('The Company cannot hold her originals', 2, { absent: [/until she completes/i, /refuse to return/i, /shall keep the employee's original/i] }), chk('Checking or copying is enough', 1, { strip: [/refuse to return them/], present: [/cop(?:y|ies)|check|verif|return/i] })],
    model: "The Company may check the Employee's original degree certificates and keep copies, and shall return the originals on the same day.",
    say: 'The original certificates belong to the Employee and she needs them for her career. We propose that the Company checks them, keeps copies and returns them the same day.', why: [/original|certificate|document/i, /pressure|hold|belong|property/i] });
  alt(E, 'ip', { text: 'The Employee gives the Company the rights in everything she made before joining and everything she makes within one (1) year after leaving.',
    risk: 'The Company would own work it never paid for, including her earlier portfolio and her next job.',
    checks: [chk('Limited to work done for the job', 2, { present: base(E, 'ip', 0).present, absent: [/everything/i] }), chk('Her personal, earlier and later work stays hers', 2, { strip: [/everything she made before joining and everything she makes[^.]*/], present: base(E, 'ip', 1).present.concat([/(?:before joining|after leaving)[^.]{0,80}(?:belong|remain|hers|her)/i]) })],
    model: 'Work that the Employee creates in the course of her duties belongs to the Company. Work that she made before joining, makes in her own time or makes after leaving belongs to the Employee.',
    say: 'The Company should own work done for the job, but not work from before or after it. We have limited the clause to her duties.', why: [/before|after|earlier|portfolio/i] });
  alt(E, 'compete', { text: 'After leaving, the Employee shall pay the Company 25% of her salary from any new employer in the same industry for two (2) years.',
    risk: 'A tax on her next job. It restrains her from working in her own field just as a non-compete does, and section 27 of the Indian Contract Act makes such restraints void.',
    checks: [chk('She owes nothing for taking a new job', 1, { absent: [/shall pay the company/i, /25%/i] })], model: '',
    say: "A payment from a new salary is a restraint on her profession, and section 27 of the Indian Contract Act makes such restraints void. The confidentiality clause already protects the Company. Please accept the deletion.", why: [/restraint|new (?:job|employer|salary)/i] });
  alt(E, 'final', { text: "If the Employee resigns, her last month's salary is forfeited and the Company has no duty to pay it.",
    risk: 'Salary already earned cannot be taken away. Section 17 of the Code on Wages, 2019 requires wages to be paid within two working days when an employee leaves.',
    checks: [chk('Paid within the legal time limit', 2, { present: base(E, 'final', 0).present, half: base(E, 'final', 0).half }), chk('Earned salary is not forfeited', 2, { absent: [/forfeit/i, /no duty to pay/i] })],
    say: 'Salary already earned is payable by law. Section 17 of the Code on Wages, 2019 requires payment within two working days of leaving, and we have replaced the clause to match.', why: [/forfeit|earned/i] });
  alt(E, 'disputes', { text: 'The Employee gives up the right to go to any court or authority against the Company and accepts the decision of its Head of Human Resources as final.',
    risk: 'The Company would judge its own case. Section 28 of the Indian Contract Act makes a complete bar on going to court void.',
    checks: [chk('She keeps her right to go to court', 2, { absent: [/gives? up|waive/i, /head of human resources/i] }), chk('A neutral route is stated', 1, { present: [/courts? (?:at|of|in|having|with)|mutual|jointly|both parties|institution|neutral|independent/i] })],
    say: 'The Company cannot be the judge in its own case, and a bar on going to court is void under section 28 of the Indian Contract Act. We propose the courts at Bengaluru.', why: [/section 28|own case|bar /i] });
  alt(E, 'probation', { text: 'The first twelve (12) months are a probation period, which the Company may extend as often as it likes, and during which it may end the employment without notice.',
    risk: 'She was offered 3 months of probation. This draft allows probation without end.', strike: { credit: 0.6, note: 'Without probation she is better off, but the Company offered 3 months and will put it back.' },
    checks: [chk('Six months or less', 2, { maxYears: 0.5 }), chk('No endless extensions', 1, { absent: [/as often as/i] }), chk('Notice applies during probation', 1, { strip: [/without (?:any )?notice/], present: [/notice/i] })],
    say: 'The offer was for 3 months of probation. We have restored it, removed the open right to extend, and added 15 days of notice for both sides.', why: [/offer|3 months|three/i, /extend|notice|open/i] });
  alt(E, 'salary', { text: 'The Company shall pay the Employee a gross annual salary of INR 24,00,000, of which 40% is payable only if the Company decides at the end of the year that its results are good.',
    severity: 'critical', risk: 'The offer was a fixed salary. Here, four rupees in every ten depend on a decision the Company makes alone.', strike: { credit: 0, note: 'She cannot sign without a salary clause. Fix it.' },
    checks: [chk('The whole salary is fixed', 3, { absent: [/only if the company decides/i, /of which 40%/i] }), chk('Paid every month', 1, { present: [/month/i] })],
    say: 'The offer was a fixed salary, not 60% fixed and 40% at the Company\'s discretion. We have restored the agreed amount, payable every month.', why: [/fixed|offer|agreed/i, /40%|discretion|decid/i] });
  alt(E, 'outside', { text: 'The Employee shall not do any other activity, paid or unpaid, at any time while she is employed, including in her own time.',
    risk: 'This would end her weekend work, and even volunteering would be a breach.',
    checks: [chk('Unpaid and personal activity is allowed', 1, { absent: [/paid or unpaid/i, /any other activity/i] }), chk('Outside work is possible with consent or by exception', 1, { present: [/consent|permission|approv|except|\bmay\b|does not (?:apply|prevent)/i] })],
    say: 'The Company can limit competing paid work, but not her personal time. We propose that other paid work needs consent, which cannot be unreasonably refused.', why: [/personal|own time|weekend|unpaid/i, /consent|reasonabl/i] });
  alt(E, 'leave', { text: 'The Employee may take leave only when the Company finds it convenient, and leave not taken in a month is lost.',
    severity: 'medium', risk: 'She could be refused leave all year and lose every day of it.',
    checks: [chk("Leave does not depend on the Company's convenience", 1, { absent: [/finds it convenient/i] }), chk('Unused leave is not lost each month', 1, { absent: [/is lost/i] }), chk('A policy or the law sets the minimum', 1, { present: [/\blaw\b|policy|entitled/i] })],
    say: "Leave should not depend on the Company's convenience or disappear each month. We propose the leave policy, with the legal minimum as a floor.", why: [/convenien|lost|disappear|legal|law|policy/i] });
  alt(E, 'data', { text: "The Company may monitor the Employee's personal phone, messages and social media accounts at any time and share what it finds with anyone.",
    risk: 'Her private life would be open to the Company and to anyone it chooses to tell.',
    checks: [chk('No monitoring of personal devices and accounts', 2, { absent: [/personal phone/i, /social media/i, /with anyone/i] }), chk('Data is used only for employment or legal duties', 1, { present: [/manage the employment|employment purposes?|legal|only for|purpose/i] }), chk('Data is kept secure', 1, { present: [/secur|protect|confiden/i] })],
    say: 'Personal phones and accounts are private and have nothing to do with the job. We propose use of personal data only to manage the employment and meet legal duties, kept secure.', why: [/privat|privacy|personal/i] });
  BANK[E].fair = { changes: 'Nothing changes without her written consent.', notice: 'Equal notice, within the 3 months she can accept.', ip: 'The Company owns job work and she keeps her own.', final: 'This matches the legal deadline for final wages.', disputes: 'The local courts are neutral and close to her.' };
  BANK[E].drop = { "The company promised a joining bonus of INR 2,00,000 by email, payable with the first salary.": 'bonus' };
  BANK[E].missing = [
    { from: 'bonus' },
    { brief: 'The company promised by email to pay INR 1,00,000 for her move, within 30 days of joining.', issue: { id: 'movegap', title: 'Missing: the relocation payment', severity: 'high', need: 2, alsoIn: ['salary'], juniorHint: 'Compare the draft with the brief. Something the Company promised is not in it. Add it here.',
      risk: 'The relocation payment was promised by email but is not in the contract. If it is not written in, it becomes hard to claim.', gate: BASE[E].missing[0].gate, gateNote: 'Your wording mentions the payment but does not oblige the Company to make it.',
      checks: [chk('The relocation payment is named', 1, { present: [/relocat|\bmov(?:e|ing)\b|shift/i] }), chk('The amount is stated', 2, { lit: ['1,00,000', '100000', '1 lakh', 'one lakh'] }), chk('The payment date is stated', 1, { present: [/within [^.]{0,30}(?:day|month)|first (?:month|salary)|on (?:the )?(?:date of )?joining/i] })],
      why: [/promis|email|offer|agreed/i, /missing|omit|not (?:in|includ)/i, /relocat|move/i], model: "The Company shall pay the Employee INR 1,00,000 for her relocation within thirty (30) days of joining.",
      modelComment: 'The relocation payment of INR 1,00,000 was promised by email but is not in the draft. We have added it so that the contract is complete.' } },
    { brief: 'The company promised health insurance for her and her parents from the first day.', issue: { id: 'insgap', title: 'Missing: health insurance', severity: 'high', need: 2, alsoIn: ['leave', 'salary'], juniorHint: 'Compare the draft with the brief. Something the Company promised is not in it. Add it here.',
      risk: 'The insurance was a reason to accept the offer, and nothing in the contract mentions it.', gate: [/\bshall\b|\bwill\b|\bmust\b|is entitled|provides?/i], gateNote: 'Your wording mentions insurance but does not oblige the Company to provide it.',
      checks: [chk('Health insurance is named', 2, { present: [/(?:health|medical)[^.]{0,20}(?:insurance|cover)/i] }), chk('It covers her parents', 1, { present: [/parent|family|dependant|dependent/i] }), chk('It starts on the first day', 1, { present: [/first day|day one|date of joining|from (?:the )?(?:start|joining)|on joining/i] })],
      why: [/promis|offer|agreed/i, /missing|omit|not (?:in|includ)/i, /insurance/i], model: 'The Company shall provide health insurance for the Employee and her parents from the first day of employment.',
      modelComment: 'Health insurance for the Employee and her parents was promised but is not in the draft. We have added it so that the contract is complete.' } }];
  BANK[E].swap = [[['INR 24,00,000'], ['INR 18,00,000'], ['INR 21,00,000'], ['INR 32,00,000'], ['INR 36,00,000']], [['INR 10,00,000', '10 lakh'], ['INR 12,00,000', '12 lakh'], ['INR 15,00,000', '15 lakh']],
    [['INR 2,00,000', '2,00,000', '200000', '2 lakh', 'two lakh'], ['INR 1,50,000', '1,50,000', '150000', '1.5 lakh', 'one and a half lakh'], ['INR 3,00,000', '3,00,000', '300000', '3 lakh', 'three lakh']],
    [['two (2) years', 'two years'], ['three (3) years', 'three years']], [['ninety (90) days', '90 days', 'Ninety days', '90-day'], ['sixty (60) days', '60 days', 'Sixty days', '60-day'], ['forty-five (45) days', '45 days', 'Forty-five days', '45-day']]];
  BANK[E].names = [['Halvonix', 'Labs', 'Private Limited']];
  BANK[E].people = ['Ira Venkat', 'Nandita Sarin', 'Tara Bhaskar', 'Leela Mathur', 'Kavya Narayan', 'Anahita Dogra', 'Ritu Solanki', 'Diya Kuriakose', 'Zoya Merchant', 'Pallavi Hegde'];
  BANK[E].keys = ['Labs', 'Consumer technology', 'senior product designer', 'Senior Product Designer', 'Head of Design', 'Bengaluru'];
  BANK[E].scenes = [['Labs', 'Consumer technology', 'senior product designer', 'Senior Product Designer', 'Head of Design', 'Bengaluru'],
    ['Finance', 'Financial services', 'risk analyst', 'Risk Analyst', 'Head of Risk', 'Mumbai'], ['Health', 'Healthcare', 'clinical data manager', 'Clinical Data Manager', 'Head of Data', 'Hyderabad'],
    ['Learning', 'Education', 'curriculum lead', 'Curriculum Lead', 'Head of Academics', 'Pune'], ['Foods', 'Food and beverage', 'brand manager', 'Brand Manager', 'Head of Marketing', 'Gurugram'],
    ['Motors', 'Automotive', 'quality engineer', 'Quality Engineer', 'Head of Quality', 'Chennai'], ['Media', 'Media', 'content editor', 'Content Editor', 'Head of Content', 'Mumbai'],
    ['Logistics', 'Logistics', 'operations manager', 'Operations Manager', 'Head of Operations', 'Ahmedabad'], ['Cloud', 'Enterprise software', 'software engineer', 'Software Engineer', 'Head of Engineering', 'Noida'], ['Realty', 'Real estate', 'sales manager', 'Sales Manager', 'Head of Sales', 'Kolkata']];
  var OWN = [["She illustrates children's books at weekends", "the children's books she illustrates at weekends", 'also illustrates books in her own time', 'her book illustrations', 'for the book work'],
    ['She writes a cooking blog at weekends', 'the cooking blog she writes at weekends', 'also writes a cooking blog in her own time', 'her cooking blog', 'for the blog'],
    ['She composes music at weekends', 'the music she composes at weekends', 'also composes music in her own time', 'her music', 'for the music'],
    ['She builds small mobile games at weekends', 'the mobile games she builds at weekends', 'also builds mobile games in her own time', 'her mobile games', 'for the games'],
    ['She sells her photographs at weekends', 'the photographs she takes at weekends', 'also takes photographs in her own time', 'her photographs', 'for the photography']];
  BANK[E].own = OWN;

  /* ================= Consultancy, for the Consultant ================= */
  alt(C, 'pay', { text: 'The Client shall pay the Consultant within thirty (30) days after its own customer has paid it for the project.',
    risk: 'She would wait for a customer she has no contract with. If it never pays, she is never paid. Section 15 of the MSMED Act, 2006 also limits the wait to 45 days from acceptance for a micro or small enterprise.',
    checks: [chk("Payment does not wait for the Client's own customer", 2, { absent: [/own customer/i, /customer has paid/i, /once it is paid/i] }), chk('Payment within 45 days of the invoice or the work', 2, { maxYears: 0.1234, halfYears: 0.165, absent: [/own customer/i], present: [/invoice|receiv|accept|deliver|complet/i] })],
    say: "The Consultant has no contract with the Client's customer and cannot carry that risk. She is a registered micro enterprise, and section 15 of the MSMED Act does not allow more than 45 days. We propose 30 days from the invoice.", why: [/own customer|no contract|risk/i] });
  alt(C, 'revisions', { title: 'New tasks', text: 'The Client may add new tasks to Schedule 1 at any time, and the fee and the dates stay the same.',
    risk: 'The scope can double while the fee stands still.', strike: { credit: 0.7, note: 'Schedule 1 then stays fixed, which protects her. Saying how new tasks are agreed avoids an argument.' },
    checks: [chk('New tasks need her agreement', 2, { present: [/agree|consent|both parties|accept/i], absent: [/stay the same/i] }), chk('New tasks are paid', 1, { strip: [/the fee and the dates stay the same/], present: [/(?:additional|further|extra|new|added)[^.]{0,120}(?:charge|rate|fee|paid|pay|cost)/i] })],
    model: 'The Client may ask for new tasks in writing. New tasks start only after both parties agree the extra fee and the new dates.',
    say: 'The fee covers the scope in Schedule 1. New tasks are welcome, but they need an agreed extra fee and new dates before work starts.', why: [/scope|new tasks/i] });
  alt(C, 'ip', { text: 'The Consultant gives the Client full ownership of the work on signing this Agreement, and shall not use similar methods or templates for any other client.',
    risk: 'She gives up the work before it exists or is paid for, and could not reuse her own methods again.',
    checks: [chk('Rights pass only on payment', 2, { strip: [/on signing this agreement/], present: base(C, 'ip', 0).present, absent: [/on signing/i] }), chk('She can keep using her own methods and templates', 2, { absent: [/shall not use similar/i], present: base(C, 'ip', 1).present })],
    say: 'Ownership should pass when the work is paid for. The existing templates and methods are used for all clients, so they stay with the Consultant, with a licence for the Client.' });
  alt(C, 'exclusive', { title: 'New clients', text: 'The Consultant shall tell the Client before she takes on any new client, and the Client may refuse permission.',
    risk: 'A three-month client would control her whole practice, and her other client names are confidential.',
    checks: [chk('She does not need permission to take clients', 1, { absent: [/permission|refuse|approv|consent/i, /shall tell the client before/i] })], model: '',
    say: "The Consultant is independent and has other clients, whose names are confidential. She cannot ask for permission to work. The confidentiality clause protects the Client, so please accept the deletion.", why: [/permission|independent/i] });
  alt(C, 'indemnity', { title: 'Delay', text: 'If any date in Schedule 1 is missed for any reason, the Consultant shall pay the Client 10% of the fee for each day of delay, without limit.',
    risk: 'After ten days she would owe more than she earns, even if the Client caused the delay. Section 74 of the Indian Contract Act allows only reasonable compensation.',
    checks: [chk('Only for delay she causes', 2, { present: [/(?:her|consultant's) (?:own )?(?:fault|breach|default)|caused by the consultant|within her control|she (?:causes|is responsible)|not (?:caused|due)/i], absent: [/for any reason/i] }), chk('The total is capped', 2, { strip: [/without (?:any )?limit/], present: base(C, 'indemnity', 1).present }), chk('10% a day is reduced', 1, { absent: [/10%/i] })],
    model: "If the Consultant misses a date in Schedule 1 through her own fault, the fee is reduced by 1% for each week of delay, up to a total of 5% of the fee.",
    say: 'A charge of 10% a day with no limit is a penalty, and it applies even when the Client causes the delay. We propose 1% a week for delay through her own fault, capped at 5% of the fee.', why: [/penalt|section 74|own fault|10%/i] });
  alt(C, 'end', { text: 'If the Client ends this Agreement early, the Consultant shall refund all fees already received.',
    risk: "The Client could take three months of work and then ask for its money back.",
    checks: [chk('She is paid for work done up to the end date', 2, { present: base(C, 'end', 0).present, absent: [/refund all/i] }), chk('Notice is required', 1, { present: [/notice/i] }), base(C, 'end', 2)],
    say: 'Fees already received pay for work already done. We propose 15 days of notice from either side and payment up to the end date.', why: [/refund|already/i] });
  alt(C, 'expenses', { text: 'The Consultant shall bear all travel, software and other costs of the project, including costs that the Client asks her to incur.',
    severity: 'medium', risk: "The Client could spend the Consultant's money.",
    checks: [chk('The Client reimburses project expenses', 2, { present: [/reimburs|client shall (?:pay|bear|refund|cover)|repay|paid by the client/i], absent: [/consultant shall bear all/i] }), chk('Approval or receipts keep it fair', 1, { present: [/approv|receipt|\bbills?\b|agreed in advance/i] })],
    say: 'Costs that the Client asks for should be paid by the Client. We propose reimbursement of reasonable expenses approved in advance, against receipts.', why: [/cost|expense|asks/i] });
  alt(C, 'status', { text: "The Consultant shall work from the Client's office from 9 am to 7 pm, six days a week, follow the instructions of its managers, and has no right to any employee benefit.",
    risk: 'All the duties of an employee with none of the protection, and no time for her other clients.',
    checks: [chk('Fixed office hours are removed', 1, { absent: [/9 am|six days a week/i] }), chk('She decides how the work is done', 2, { present: [/independent|decides?|own (?:time|hours|way|method)|how (?:and when )?the work/i], absent: [/follow the instructions of its managers/i] })],
    say: 'The Consultant is an independent contractor with other clients, not an employee. We propose the usual clause: she decides how the work is done and handles her own taxes.', why: [/independent|employee|other clients|control/i] });
  alt(C, 'quality', { text: "The Consultant guarantees that the project will increase the Client's revenue and shall return the fee if it does not.",
    risk: "She can promise good work. She cannot promise the Client's sales.",
    checks: [chk('The promise of results is removed', 2, { absent: [/guarantee/i, /increase the client's revenue/i, /return the fee/i] }), chk('A professional standard replaces it', 1, { present: [/reasonabl|skill|\bcare\b|professional|industry standard/i] })],
    say: "Revenue depends on many things outside the Consultant's control. We propose the usual professional standard of reasonable skill and care.", why: [/control|result|revenue|guarantee/i, /skill|standard/i] });
  alt(C, 'confidential', { text: 'The Consultant shall keep everything about the Client and the project secret forever, including public information, and the Client has no similar duty.',
    risk: 'She could not even repeat what is on the Client\'s website, and her own methods get no protection.',
    checks: [chk('The duty is mutual', 2, { present: [/(?:each|both|either|neither) part|mutual/i], absent: [/no similar duty/i] }), chk('Public information is not covered', 1, { absent: [/including public information/i, /forever/i] })],
    say: 'Confidentiality should work both ways and cannot cover public information. We propose the same duty for each party, limited to this project.', why: [/both|mutual|each|public|forever/i] });
  alt(C, 'law', { text: 'This Agreement is governed by the laws of England, and the courts at London shall have exclusive jurisdiction.',
    risk: 'The brief accepts Delhi courts. An individual cannot chase an unpaid invoice in London.', strike: { credit: 0.3, note: 'With no clause, the law and the court become a separate dispute. State them.' },
    checks: [chk('Indian law applies', 1, { present: [/laws? of india|indian law/i], absent: [/laws of england/i] }), chk('The agreed Indian court replaces London', 1, { lit: ['Delhi'], absent: [/london/i] })],
    say: 'Both parties are in India, and a London court would make any claim too costly. We propose Indian law and the courts at Delhi.', why: [/india|foreign|cost|travel|local|both parties/i] });
  BANK[C].pick = 6;
  BANK[C].fair = { pay: 'Within 30 days, and acceptance is tested against the schedule.', revisions: 'Two rounds are included and more work is paid, as the brief asks.', ip: 'Rights pass on payment, and she keeps her own tools.', indemnity: 'Her own breach, direct loss, and a cap at the fees.', end: 'Equal notice and payment for work done.' };
  BANK[C].drop = { 'The last project slipped because the client sent its material late. Protect her dates this time.': 'inputs' };
  BANK[C].missing = [
    { from: 'inputs' },
    { brief: 'Two clients paid her late last year. She wants interest of 1.5% per month on late payments.', issue: { id: 'intgap', title: 'Missing: interest on late payment', severity: 'high', need: 2, alsoIn: ['pay'], juniorHint: 'The brief asks for something about late payment that the draft does not have. Add it here.',
      risk: 'If the Client pays late, nothing happens. A stated rate gives it a reason to pay on time.', gate: [/\bshall\b|\bwill\b|\bmust\b|payable|carries|bears/i], gateNote: 'Your wording mentions interest but does not oblige the Client to pay it.',
      checks: [chk('Interest is payable on late amounts', 2, { present: [/interest[^.]{0,120}(?:late|overdue|delay|unpaid|after)|(?:late|overdue|delay|unpaid)[^.]{0,120}interest/i] }), chk('The rate is stated', 1, { present: [/\d ?(?:%|per ?cent)|rate/i] })],
      why: [/late|overdue|delay/i, /missing|silent|does not|on time/i], model: 'If the Client pays any amount late, it shall pay interest of 1.5% per month on that amount from the due date until payment.',
      modelComment: 'The draft says nothing about late payment. We have added interest of 1.5% per month, which applies only if a payment is late.' } },
    { brief: 'The client agreed on a call to pay 30% of the fee in advance.', issue: { id: 'advgap', title: 'Missing: the advance', severity: 'high', need: 2, alsoIn: ['pay'], juniorHint: 'Compare the draft with the brief. Something the Client agreed to is not in it. Add it here.',
      risk: 'The advance was agreed on a call. If it is not in the contract, she starts work with nothing paid.', gate: [/\bshall\b|\bwill\b|\bmust\b|payable/i], gateNote: 'Your wording mentions the advance but does not oblige the Client to pay it.',
      checks: [chk('30% of the fee', 2, { present: [/\b30 ?(?:%|per ?cent)|thirty per ?cent/i] }), chk('Paid before the work starts', 2, { present: [/advance|before (?:the )?(?:work|project|services|consultant)|on signing|upfront|up front/i] })],
      why: [/agreed|call|advance/i, /missing|omit|not (?:in|includ)|does not/i], model: 'The Client shall pay 30% of the fee in advance, before the Consultant starts work.',
      modelComment: 'The 30% advance was agreed on a call but is not in the draft. We have added it, payable before work starts.' } }];
  BANK[C].swap = [[['Delhi'], ['Mumbai'], ['Pune'], ['Jaipur'], ['Kochi'], ['Chandigarh']],
    [['one hundred and twenty (120) days', 'four months'], ['ninety (90) days', 'three months'], ['one hundred and eighty (180) days', 'six months'], ['one hundred and fifty (150) days', 'five months']]];
  BANK[C].names = [['Torvella', 'Health', 'Private Limited']];
  BANK[C].people = ['Anvi Raghuram', 'Mira Talwar', 'Sana Qadri', 'Nilima Joshi', 'Farah Contractor', 'Esha Bhandari', 'Rukmini Pai', 'Aditi Lamba', 'Joanna Pinto', 'Shreya Barua'];
  BANK[C].keys = ['Health', 'Health technology', 'user-research', 'healthcare'];
  BANK[C].scenes = [['Health', 'Health technology', 'user-research', 'healthcare'], ['Learning', 'Education', 'curriculum-design', 'education'], ['Homes', 'Real estate', 'interior-design', 'real estate'], ['Foods', 'Food and beverage', 'food-safety', 'food'],
    ['Motors', 'Automotive', 'industrial-design', 'automotive'], ['Apparel', 'Fashion', 'brand-design', 'fashion'], ['Finance', 'Financial services', 'content-writing', 'finance'], ['Hotels', 'Travel and hospitality', 'photography', 'hospitality'], ['Energy', 'Renewable energy', 'site-survey', 'energy'], ['Games', 'Gaming', 'sound-design', 'gaming']];

  var STEMS = ['Bluemarket', 'Tarang', 'Kelvora', 'Ostravel', 'Halvonix', 'Torvella', 'Quillmere', 'Nembari', 'Vastrell', 'Orbanti', 'Syndrel', 'Palvaro', 'Jessamir', 'Corvanta', 'Dravine', 'Fennoria', 'Galtrix', 'Ilmora', 'Jorvella', 'Kestrana', 'Lumbrick', 'Marvenza', 'Nolvane', 'Relvix', 'Sorvane', 'Ulmeric', 'Velmora', 'Wrenvik', 'Yestrin', 'Zorbane'];

  /* ---------- builder ---------- */
  function rng(seed) { var a = parseInt(seed, 16) >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, R) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function deep(o, f) {      // copy, changing every string and leaving the marking patterns alone
    if (typeof o === 'string') return f(o);
    if (o instanceof RegExp || o === null || typeof o !== 'object') return o;
    if (Array.isArray(o)) return o.map(function (x) { return deep(x, f); });
    var r = {}; Object.keys(o).forEach(function (k) { r[f(k)] = k === 'id' || k === 'severity' || k === 'alsoIn' ? o[k] : deep(o[k], f); }); return r;
  }
  function choose(type, seed) {
    var B = BANK[type], X = BASE[type], R = rng(seed);
    var miss = Math.floor(R() * B.missing.length), gone = B.missing[miss].slot;
    var slots = X.clauses.filter(function (c) { return c.id !== gone && (c.issue || B.risks[c.id]); });
    var pick = {}, order = shuffle(slots, R), crit = 0;
    order = order.map(function (c) {
      var opts = (c.issue ? [0] : []).concat((B.risks[c.id] || []).map(function (_, i) { return i + 1; })), v = opts[Math.floor(R() * opts.length)];
      return { id: c.id, v: v, crit: issueOf(type, c.id, v).severity === 'critical' };
    });
    order.forEach(function (c) { if (c.crit && crit < 2) { pick[c.id] = c.v; crit++; } });         // always two critical risks
    order.forEach(function (c) { if (Object.keys(pick).length < B.pick && !(c.id in pick)) pick[c.id] = c.v; });
    return { miss: miss, pick: pick, scene: Math.floor(R() * B.scenes.length), R: R };
  }
  function issueOf(type, id, v) { return v ? BANK[type].risks[id][v - 1].issue : BASE[type].clauses.filter(function (c) { return c.id === id; })[0].issue; }
  function build(type, seed) {
    var B = BANK[type], X = BASE[type], P = choose(type, seed), R = P.R, map = {}, ms = B.missing[P.miss];
    function put(from, to) { from.forEach(function (f, i) { if (f !== to[i]) map[f] = to[i]; }); }
    B.swap.forEach(function (g) { put(g[0], g[Math.floor(R() * g.length)]); });
    var sc = B.scenes[P.scene], stems = shuffle(STEMS, R);
    B.keys.forEach(function (k, i) { if (k !== sc[i] && !(k in map && /^[A-Z][a-z]+$/.test(k) && B.names.some(function (n) { return n[1] === k; }))) map[k] = sc[i]; });
    B.names.forEach(function (n, i) { delete map[n[1]]; var w = sc[i];
      put([n[0] + ' ' + n[1] + ' ' + n[2], n[0] + ' ' + n[1], n[0]], [stems[i] + ' ' + w + ' ' + n[2], stems[i] + ' ' + w, stems[i]]); });
    if (B.people) put([B.people[0]], [B.people[Math.floor(R() * B.people.length)]]);
    if (B.own) put(B.own[0], B.own[Math.floor(R() * B.own.length)]);
    var keys = Object.keys(map).sort(function (a, b) { return b.length - a.length; });
    var re = keys.length ? new RegExp('(^|[^\\w,.])(' + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')(?![\\w])', 'g') : null;
    function f(s) { return re ? s.replace(re, function (_, a, k) { return a + map[k]; }) : s; }

    var clauses = [];
    X.clauses.forEach(function (c) {
      if (c.id === ms.slot) return;
      if (c.id in P.pick) { var v = P.pick[c.id], alt = v ? B.risks[c.id][v - 1] : null; clauses.push({ id: c.id, title: alt && alt.title || c.title, text: alt ? alt.text : c.text, issue: issueOf(type, c.id, v) }); return; }
      if (!c.issue) { clauses.push({ id: c.id, title: c.title, text: c.text, clean: c.clean }); return; }
      if (c.issue.model && B.fair[c.id]) clauses.push({ id: c.id, title: c.title, text: c.issue.model, clean: B.fair[c.id] });
    });
    B.missing.forEach(function (m, i) {        // what the draft is not missing must be in it
      if (i === P.miss || !m.showWhenNot) return; var b = X.missing[0];
      clauses.splice(clauses.length - 1, 0, { id: 'has-' + b.id, title: m.showWhenNot.title, text: b.model, clean: m.showWhenNot.clean });
    });
    var brief = X.brief.filter(function (b) { return !B.drop[b] || (ms.from && B.drop[b] === ms.from); });
    if (ms.brief) brief = brief.concat([ms.brief]);
    var ex = deep({ id: 0, doc: X.doc, title: X.title, facts: X.facts, story: X.story, brief: brief, parties: X.parties, clauses: clauses, missing: [ms.from ? X.missing[0] : ms.issue] }, f);
    ex.id = type; ex.seed = seed; ex.short = X.short;
    ex.title = X.title.replace(/^Software services MSA/, 'MSA');
    return ex;
  }
  /* what makes two contracts "the same": the set of risks and what is missing */
  function parts(type, seed) { var c = choose(type, seed); return { risks: Object.keys(c.pick).map(function (k) { return k + c.pick[k]; }).sort(), miss: 'm' + c.miss, scene: 's' + c.scene }; }
  function sig(type, seed) { var p = parts(type, seed); return p.risks.join(',') + p.miss; }
  function next(type, seen, random) {
    random = random || Math.random; var used = {}, count = {}, best = null, bestScore = Infinity;
    seen = seen || [];
    seen.forEach(function (s, i) { var p = parts(type, s), w = 1 + 3 * Math.max(0, i - seen.length + 4) / 4; used[sig(type, s)] = 1; p.risks.concat([p.miss + '*', p.scene]).forEach(function (k) { count[k] = (count[k] || 0) + w * (/^s|\*$/.test(k) ? 2 : 1); }); });
    for (var i = 0, tries = 0; i < 60 && tries < 5000; tries++) {
      var s = ('000000' + Math.floor(random() * 16777216).toString(16)).slice(-6); if (used[sig(type, s)]) continue; i++;
      var p = parts(type, s), sc = p.risks.concat([p.miss + '*', p.scene]).reduce(function (a, k) { return a + (count[k] || 0); }, 0);
      if (sc < bestScore) { bestScore = sc; best = s; }
    }
    return best;
  }
  var api = { build: build, next: next, sig: sig, parts: parts, types: Object.keys(BASE), BANK: BANK, BASE: BASE, issueOf: issueOf };
  if (node) module.exports = api; else root.VBPracticeBank = api;
})(this);
