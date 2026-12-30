/* Verbatra redlining practice: the exercises. Add one by copying a block, then run node _qa/qc_practice.js.
   Severity, checks and model answers are explained in /verbatra-practice-engine.js. All people, companies and facts are invented. */
/* Exercise: one-way NDA, acting for the Recipient. Companies and facts are invented. */
(function (root) {
  'use strict';
  var ex = {
    id: 'nda-recipient-01', doc: 'Non-Disclosure Agreement', short: 'NDA',
    title: 'One-way NDA, acting for the Recipient',
    facts: { Industry: 'Retail analytics', Law: 'India', 'Your side': 'Recipient' },
    story: 'Bluemarket Retail wants your client, Tarang Forecasting, to look at its sales data before a possible project. Bluemarket has sent its own NDA. Mark it up for Tarang.',
    brief: [
      'Confidentiality for up to 3 years is fine. Trade secrets can stay protected for longer.',
      'Our analysts and outside advisers must be able to see the data.',
      'We keep ownership of our own models and methods.',
      'We work with other retailers and will keep doing so.',
      'We will pay for proven direct loss caused by our own breach, up to INR 50 lakh.',
      'Indian law and Mumbai courts are fine.'
    ],
    parties: 'This Non-Disclosure Agreement is made between Bluemarket Retail Limited (the "Discloser") and Tarang Forecasting Private Limited (the "Recipient").',
    clauses: [
      { id: 'purpose', title: 'Purpose',
        text: 'The Discloser will share information with the Recipient so that the parties can assess a possible engagement for retail demand forecasting (the "Purpose").',
        clean: 'It is specific and matches the deal. Nothing here hurts the Recipient.' },
      { id: 'def', title: 'Confidential Information',
        text: '"Confidential Information" means all information of any kind relating to the Discloser, in any form, whether or not marked as confidential, including information that the Recipient could not reasonably have known to be confidential.',
        issue: { severity: 'high',
          risk: 'With no marking or reasonableness test, the Recipient can breach the NDA without any way of knowing it.',
          strike: { credit: 0, note: 'An NDA cannot work without a definition. Narrow it instead of deleting it.' },
          checks: [
            { label: 'Protection depends on marking or on what a reasonable person would treat as confidential', w: 2,
              strip: [/whether or not (?:it is |they are )?(?:so )?(?:marked|identified|designated|labell?ed)[^,.;]*/, /could not reasonably[^,.;]*/],
              present: [/(?:marked|designated|identified|labell?ed|stamped)[^.]{0,60}confidential/i, /reasonabl[ey][^.]{0,90}(?:confidential|understood|understand|regard|consider|expect|know)/i, /confidential[^.]{0,60}reasonabl[ey]/i] },
            { label: 'Information the Recipient could not have known was confidential is taken out', w: 1, absent: [/could not reasonably/i, /even if[^.]{0,40}(?:not|un)[^.]{0,20}know/i] }
          ],
          why: [/mark|label/i, /reasonabl/i, /broad|wide|vague|open-ended|unlimited|everything|any(?:thing| information)/i, /know(?:ing)?\b|identify/i],
          model: '"Confidential Information" means all information relating to the Discloser, in any form, that is marked as confidential or that a reasonable person would understand to be confidential from its nature or the way it was disclosed.',
          modelComment: 'As drafted, the Recipient could be in breach without knowing it. We propose the usual test: marked as confidential, or reasonably understood to be.' } },
      { id: 'use', title: 'Use and disclosure',
        text: "The Recipient shall use the Confidential Information only for the Purpose and shall not disclose it to any person, including its own directors, employees and professional advisers, without the Discloser's prior written consent in each case.",
        issue: { severity: 'high',
          risk: 'The people who must do the work cannot see the data. The Recipient would breach this on day one.',
          strike: { credit: 0, note: 'This is the core promise of any NDA. The Discloser will not sign without it, so add an exception instead.' },
          checks: [
            { label: 'Its own people and advisers can receive the information', w: 2,
              absent: [/including its own (?:directors|employees)/i],
              present: [/(?:may|except|other than|save|permitted|entitled|unless|apart from)[^.]{0,140}(?:employees|representatives|personnel|advis[eo]rs|directors|officers|staff|analysts|consultants)/i] },
            { label: 'Limited to people who need to know', w: 1, present: [/need(?:s|ed)?[ -]to[ -](?:know|have|see|access|receive|use)/i, /who (?:reasonably )?(?:need|require)/i, /need[- ]to[- ]know/i] },
            { label: 'Those people are bound by similar confidentiality duties', w: 1, present: [/\bbound\b|obligations? of confiden|confidentiality (?:obligations?|dut|undertak)|dut(?:y|ies) of confiden|similar (?:obligations?|terms)|responsible for|liable for/i] }
          ],
          why: [/need[- ]to[- ]know|need (?:access|to see|it)/i, /employee|team|staff|analyst|advis|people|personnel|representative/i, /practical|unworkable|impossible|cannot (?:do|perform|assess|evaluate)/i],
          model: 'The Recipient shall use the Confidential Information only for the Purpose and shall not disclose it to any person, except to its directors, employees and professional advisers who need to know it for the Purpose and who are bound by similar confidentiality obligations.',
          modelComment: 'Our team and advisers need access to assess the project. We propose need-to-know access for people bound by similar duties.' } },
      { id: 'care', title: 'Standard of care',
        text: 'The Recipient shall protect the Confidential Information with the same care it uses for its own confidential information, and in any case with reasonable care.',
        clean: 'Same care as your own information, with reasonable care as the floor, is the market standard.' },
      { id: 'legal', title: 'Disclosure required by law',
        text: 'If the Recipient is required by law or by a court or regulator to disclose Confidential Information, it may do so, provided that it gives the Discloser prompt written notice where the law allows and discloses only what is required.',
        clean: 'This one protects the Recipient. It already allows compelled disclosure on fair terms.' },
      { id: 'return', title: 'Return and destruction',
        text: "Within twenty-four (24) hours of the Discloser's request, the Recipient shall return or destroy all Confidential Information and every copy of it, including automatic backups and any copy that the Recipient is required by law to keep.",
        issue: { severity: 'medium',
          risk: 'Backups cannot be wiped in a day, and records the law requires you to keep cannot be destroyed at all.',
          strike: { credit: 0, note: 'The Discloser is entitled to get its information back. Fix the detail and keep the clause.' },
          checks: [
            { label: 'Automatic backups are carved out', w: 2, strip: [/including (?:all )?(?:automatic )?back-?\s?ups?/],
              present: [/(?:except|other than|save|retain|keep|not (?:be )?(?:required|appl|extend)|exclud|need not|provided that)[^.]{0,170}back-?\s?ups?/i, /back-?\s?ups?[^.]{0,120}(?:retain|kept|exclud|exempt|not (?:be )?required|need not|ordinary|normal)/i] },
            { label: 'Copies the law requires can be kept', w: 2, strip: [/including[^.]{0,40}any copy that the recipient is required by law to keep/],
              present: [/(?:except|other than|save|retain|keep|not (?:be )?(?:required|appl)|exclud|need not)[^.]{0,170}(?:by law|law\b|legal|regulat|statut|complian)/i, /(?:by law|legal|regulat|statut|complian)[^.]{0,100}(?:retain|kept|keep|exclud|exempt)/i] },
            { label: 'A workable deadline replaces 24 hours', w: 1, absent: [/twenty[- ]four|\b24\b|\bhours?\b/i, /\b(?:immediately|forthwith)\b/i] }
          ],
          why: [/back-?\s?up/i, /law|legal|regulat|statut|retention/i, /24|hours|time|deadline|practical|feasible|possible/i],
          model: "Within thirty (30) days of the Discloser's request, the Recipient shall return or destroy all Confidential Information and every copy of it, except automatic backups and any copy that the Recipient is required by law to keep, which stay subject to this Agreement.",
          modelComment: 'Backups cannot be erased within 24 hours and some records must be kept by law. We propose 30 days with these two exceptions, and retained copies stay confidential.' } },
      { id: 'ip', title: 'Work created by the Recipient',
        text: 'All analyses, feedback, software and other work that the Recipient creates in connection with the Purpose, whether or not it contains Confidential Information, shall vest in the Discloser on creation, and the Recipient assigns all rights in it to the Discloser.',
        issue: { severity: 'critical',
          risk: "An IP assignment hidden in an NDA. Tarang would give away its own models before any contract or fee exists.",
          strike: { credit: 0.9, note: 'Deleting it works. A line saying each side keeps its own IP makes the position clear.' },
          checks: [
            { label: "The assignment of the Recipient's work is removed", w: 3, strip: [/whether or not it contains confidential information/],
              absent: [/(?:shall|will|to) (?:automatically )?vest in the discloser/i, /recipient (?:hereby )?assigns/i, /(?:owned by|property of|belongs? to) the discloser/i],
              unless: [/recipient (?:shall |will )?(?:retain|own|keep)s?[^.]{0,80}(?:work|analys|software|model|method|rights)/i],
              half: [/(?:only )?to the extent|only (?:the )?(?:part|portion)|that (?:contains?|incorporates?|reproduces?)/i] },
            { label: 'It is clear that the Recipient keeps its own work', w: 1,
              present: [/recipient[^.]{0,60}(?:retain|\bowns?\b|keep|remain the owner)/i, /(?:vest in|belongs? to|owned by|property of|remain with) the recipient/i, /no (?:licen[cs]e|right|transfer|assignment)/i, /nothing in this (?:agreement|clause)/i, /each party[^.]{0,40}(?:retain|own|keep)/i] }
          ],
          why: [/\bip\b|intellectual property|ownership|\bown\b|assign/i, /model|method|pre-existing|our (?:own )?work|software/i, /\bnda\b|services? agreement|separate agreement|definitive/i],
          model: 'All analyses, feedback, software and other work that the Recipient creates in connection with the Purpose shall belong to the Recipient, excluding any Confidential Information it contains, which remains the property of its owner.',
          modelComment: "An NDA should not transfer IP. We need to keep our own models and methods. Your data stays yours, and project IP can be agreed in a services agreement." } },
      { id: 'compete', title: 'Restriction on business',
        text: 'For five (5) years from the date of this Agreement, the Recipient shall not provide services to, or carry on any business with, any person who competes with the Discloser, and shall not solicit any customer, supplier or employee of the Discloser.',
        issue: { severity: 'critical',
          risk: "This blocks Tarang from its own market for five years. Section 27 of the Indian Contract Act, 1872 makes agreements in restraint of trade void, but do not rely on that and sign.",
          strike: { credit: 1, note: 'Correct. A non-compete does not belong in an NDA, and deleting it is the cleanest answer.' },
          checks: [
            { label: "The bar on working with the Discloser's competitors is gone", w: 3, absent: [/shall not[^.;]{0,70}(?:provide|carry on|compete|render|engage in|do business|work with)/i] },
            { label: 'The non-solicit is removed or cut to 2 years or less', w: 1, any: [{ absent: [/solicit/i] }, { maxYears: 2 }] }
          ],
          why: [/section 27|\bs\.? ?27\b|restraint/i, /non-?compete|compet|other (?:clients|retailers|customers)/i, /business|market|trade/i],
          model: '',
          modelComment: 'We serve other retailers and cannot accept a non-compete in an NDA. It is also a restraint of trade under section 27 of the Indian Contract Act. Your information is already protected by clause 3, so please accept the deletion.' } },
      { id: 'indemnity', title: 'Indemnity and liability',
        text: "The Recipient shall indemnify the Discloser against any and all losses, whether direct, indirect or consequential, arising in any way in connection with this Agreement, whether or not caused by the Recipient, and the Recipient's liability shall be unlimited.",
        issue: { severity: 'critical',
          risk: "Unlimited liability for losses the Recipient did not cause. One claim could finish a small company.",
          strike: { credit: 0.75, note: 'Deleting it is a fair opening move, but the brief lets you offer capped liability for direct loss. That closes faster.' },
          checks: [
            { label: "Liability applies only to the Recipient's own breach or fault", w: 2, strip: [/whether or not (?:it is |they are )?caused by the recipient/],
              present: [/breach|default|negligen|wil?lful|misconduct|\bfault\b|caused by the recipient/i], absent: [/whether or not[^.]{0,30}(?:caused|breach|fault)/i] },
            { label: 'Indirect and consequential loss is out', w: 1, any: [{ absent: [/indirect|consequential/i] },
              { present: [/(?:\bnot\b|\bno\b|exclud\w*|neither|without|other than|except)[^.]{0,90}(?:indirect|consequential)/i], absent: [/whether direct, indirect/i] }] },
            { label: 'Liability has a cap', w: 2, strip: [/not (?:be )?limited(?: to)?/, /without limit\w*/],
              present: [/not exceed|\bcap(?:ped)?\b|\blimited to\b|\bmaximum\b|\bup to\b|no more than|not (?:be )?more than/i], absent: [/unlimited/i] }
          ],
          why: [/unlimited|uncapped|\bcap\b|capped|limit/i, /fault|caus|breach|control/i, /indirect|consequential|direct loss|proven/i],
          model: "The Recipient shall indemnify the Discloser against proven direct losses caused by the Recipient's breach of this Agreement, excluding indirect or consequential losses, and the Recipient's total liability shall not exceed INR 50,00,000.",
          modelComment: 'We accept responsibility for our own breach. We cannot accept unlimited liability for losses we did not cause. We propose proven direct loss, capped at INR 50 lakh.' } },
      { id: 'warranty', title: 'No warranty, no commitment',
        text: 'The Discloser gives no warranty that the Confidential Information is accurate or complete. Neither party is obliged to enter into any further agreement.',
        clean: 'Normal in every NDA. The information is shared only for evaluation, and the second sentence protects both sides.' },
      { id: 'term', title: 'Term',
        text: "This Agreement starts on its date and the Recipient's obligations under it shall continue in perpetuity.",
        issue: { severity: 'high',
          risk: 'The Recipient would have to track and protect ordinary sales data forever.',
          strike: { credit: 0, note: 'With no term at all, the end date becomes a dispute. Put a number in.' },
          checks: [
            { label: 'Perpetual obligations are removed (trade secrets may last longer)', w: 1,
              strip: [/(?:perpetu\w*|indefinite\w*)[^.,;]{0,50}trade secrets?/, /trade secrets?[^.]{0,140}/], absent: [/perpetu|indefinite|forever|without (?:any )?(?:time )?limit/i] },
            { label: 'A fixed period of 3 years or less', w: 2, maxYears: 3, halfYears: 5 }
          ],
          why: [/perpetu|forever|indefinite|unlimited/i, /year/i, /fixed|period|commercial (?:life|value)|stale|out of date|standard|market/i, /trade secret/i],
          model: "This Agreement starts on its date and the Recipient's obligations under it shall continue for three (3) years, except for trade secrets, which stay protected for as long as they remain trade secrets.",
          modelComment: 'Sales data loses its value over time, so a perpetual duty is out of proportion. We propose 3 years, with trade secrets protected for as long as they qualify.' } },
      { id: 'injunction', title: 'Injunction',
        text: 'The Discloser may apply to a competent court for an injunction or other relief to prevent or stop a breach of this Agreement.',
        clean: 'It only lets the Discloser ask a court. The court still decides, so there is little to win by fighting it.' },
      { id: 'amend', title: 'Changes to this Agreement',
        text: "The Discloser may amend this Agreement at any time by written notice to the Recipient, and the Recipient's continued receipt of Confidential Information shall count as acceptance.",
        issue: { severity: 'high',
          risk: 'Every point you win can be reversed by a single notice from the Discloser.',
          strike: { credit: 0.6, note: 'This removes the danger, but say how changes are made: in writing, signed by both parties.' },
          checks: [
            { label: 'The Discloser cannot change the terms alone', w: 2, absent: [/discloser may (?:unilaterally )?(?:amend|vary|change|modify)/i], unless: [/(?:recipient's|recipient's prior|with the)[^.]{0,30}(?:consent|agreement|approval|signature) ?(?:of the recipient)?/i] },
            { label: 'Changes need the written agreement of both parties', w: 2,
              present: [/(?:sign|writ|agree)[^.]{0,90}(?:both|each|the) part(?:y|ies)/i, /(?:both|each|the) part(?:y|ies)[^.]{0,90}(?:sign|writ|agree)/i, /recipient's[^.]{0,20}written (?:consent|agreement|approval)/i, /mutual[^.]{0,20}(?:written|agreement|consent)/i] },
            { label: 'Silence or continued use no longer counts as acceptance', w: 1, absent: [/count as acceptance|deemed (?:to )?(?:accept|be accept)|constitutes? acceptance/i] }
          ],
          why: [/unilateral|one[- ]sided|alone|without our|only (?:one|the discloser)/i, /both|mutual|signed|consent/i, /accept|silence|notice/i],
          model: 'This Agreement may be amended only in writing signed by both parties.',
          modelComment: 'A one-sided right to amend would undo everything agreed here. We propose the standard position: changes in writing, signed by both parties.' } },
      { id: 'law', title: 'Governing law and courts',
        text: 'This Agreement is governed by the laws of India, and the courts at Mumbai shall have exclusive jurisdiction.',
        clean: 'The brief says Indian law and Mumbai courts are fine. Do not spend goodwill on a point your client has already accepted.' }
    ],
    missing: [
      { id: 'exclusions', title: 'Missing: standard exclusions', severity: 'critical', alsoIn: ['def', 'use'],
        juniorHint: 'One standard protection for a Recipient does not appear anywhere in this NDA. Add it here.',
        risk: 'Nothing says that public information, or information Tarang already had, falls outside the NDA. Gaps like this are easy to miss because there is no bad wording to spot.',
        gate: [/not include|exclud|except|(?:do|does|shall|will) not (?:apply|cover|extend)|other than|not (?:be )?(?:considered|treated|regarded|deemed|confidential)|\bnot confidential/i],
        gateNote: 'Your wording lists these items but does not say they are excluded. That can make things worse.',
        checks: [
          { label: 'Public information', w: 1, present: [/public(?:ly)?\b|generally (?:available|known)/i] },
          { label: 'Information the Recipient already knew', w: 1, present: [/already (?:\w+ )?(?:known|knew|in|had|held|possess)|(?:prior to|before) (?:the |its |such )?(?:disclosure|receipt|receiving)|previously known|lawfully (?:known|possess|in)/i] },
          { label: 'Information developed independently', w: 1, present: [/independent(?:ly)?[^.]{0,20}(?:develop|creat|deriv|develop)|(?:develop|creat)\w* independent/i] },
          { label: 'Information received from a third party who was free to share it', w: 1, present: [/third[- ]part(?:y|ies)|another (?:source|person)/i] }
        ],
        why: [/exclu|exception|carve/i, /public|already (?:kn|had)|independent/i, /standard|usual|market|missing/i],
        model: 'Confidential Information does not include information that: (a) is or becomes public other than through a breach by the Recipient; (b) was already known to the Recipient before disclosure; (c) is independently developed by the Recipient; or (d) is lawfully received from a third party free to disclose it.',
        modelComment: 'The draft has no standard exclusions. We have added the usual four, so that public or independently held information is not restricted.' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports[ex.id] = ex; else (root.VBExercises = root.VBExercises || {})[ex.id] = ex;
})(this);
/* Exercise: Master Service Agreement on the provider's paper, acting for the Customer. Companies and facts are invented. */
(function (root) {
  'use strict';
  var ex = {
    id: 'msa-customer-01', doc: 'Master Service Agreement', short: 'MSA',
    title: 'Software services MSA, acting for the Customer',
    facts: { Industry: 'Software for a food business', Law: 'India', 'Your side': 'Customer' },
    story: 'Kelvora Foods is hiring Ostravel Systems to build and support its order management software. Ostravel has sent its standard terms. Mark them up for Kelvora.',
    brief: [
      'We must own the custom software once we have paid for it. Ostravel can keep its own existing tools if we get a licence to use them.',
      'Our customer data is used only to run this service.',
      'A liability cap is fine at 12 months of fees or more, but not for confidentiality, data or deliberate wrongdoing.',
      'Yearly price increases are fine up to 5%, with notice.',
      'We need a way out, and help moving to another provider if we leave.',
      'Indian law and Bengaluru courts are fine.'
    ],
    parties: 'This Master Service Agreement is made between Ostravel Systems Private Limited (the "Provider") and Kelvora Foods Private Limited (the "Customer").',
    clauses: [
      { id: 'services', title: 'Services',
        text: 'The Provider shall provide the software development and support services described in each statement of work signed by both parties.',
        clean: 'Scope sits in signed statements of work, which is how an MSA should operate.' },
      { id: 'fees', title: 'Invoices and payment',
        text: 'The Customer shall pay each undisputed invoice within thirty (30) days of receiving it. Taxes are payable in addition, as required by law.',
        clean: 'Thirty days is normal, and the word "undisputed" already protects the Customer.' },
      { id: 'price', title: 'Price changes',
        text: 'The Provider may increase its fees at any time by any amount, with effect from the date it notifies the Customer.',
        issue: { severity: 'high',
          risk: 'The Customer cannot budget. The Provider could double its price in the middle of a project.',
          strike: { credit: 0.8, note: 'Deleting it works, since fees then stay as agreed. The brief allows a capped yearly increase, which the Provider will accept faster.' },
          checks: [
            { label: 'Any increase is capped or needs agreement', w: 2,
              present: [/not exceed|(?:no|not) more than|\bup to\b|\bcap(?:ped)?\b|\bmaximum\b|\d+ ?(?:%|per ?cent)|consumer price|inflation/i, /(?:customer(?:'s)?|both parties|mutual)[^.]{0,40}(?:consent|agree|approv)|agreed (?:in writing )?by (?:both|the) part/i], absent: [/by any amount/i] },
            { label: 'It cannot happen at any time', w: 1, absent: [/at any time/i] },
            { label: 'The Customer gets advance notice', w: 1, present: [/(?:day|week|month)s?'?[^.]{0,40}(?:notice|notif|written|before|prior)/i, /(?:notice|notif)[^.]{0,40}(?:day|week|month)/i, /(?:prior|advance)[^.]{0,20}notice/i] }
          ],
          why: [/budget|predict|certain|plan/i, /\bcap\b|capped|limit|5 ?%|per ?cent/i, /unilateral|any (?:time|amount)|one[- ]sided/i, /notice/i],
          model: "The Provider may increase its fees once in each contract year by not more than 5%, with effect from at least sixty (60) days after it notifies the Customer in writing.",
          modelComment: 'We need to be able to budget. We propose one increase a year, capped at 5%, with 60 days of written notice.' } },
      { id: 'ip', title: 'Ownership of work',
        text: 'All software, documents and other work that the Provider creates for the Customer, including work the Customer has paid for, shall remain the property of the Provider.',
        issue: { severity: 'critical',
          risk: 'The Customer would pay for custom software and own none of it. It could not even move the code to a new developer.',
          strike: { credit: 0.2, note: 'Silence does not help here. Under section 17 of the Copyright Act, 1957 the starting point is that the author side owns the work, so you need a written assignment.' },
          checks: [
            { label: 'The Customer owns the custom work', w: 3,
              present: [/(?:vests? in|belongs? to|property of|owned by|pass(?:es)? to|transfer(?:s|red)? to) the customer/i, /customer (?:shall |will )?(?:exclusively )?owns?\b/i, /assigns?[^.]{0,90}to the customer/i],
              absent: [/customer has paid for, shall remain the property of the provider/i] },
            { label: 'The Provider keeps its existing tools, with a licence for the Customer', w: 1,
              present: [/(?:pre-?existing|existing|background|own tools)[^.]{0,160}(?:licen[cs]e|right to use|may use)/i], },
          ],
          why: [/paid|pay(?:ing|ment)?/i, /\bown(?:s|ed|ership)?\b|assign|\bip\b|intellectual/i, /custom|bespoke|specific(?:ally)? for/i],
          model: "All software, documents and other work that the Provider creates for the Customer shall belong to the Customer once paid for, and the Provider assigns all rights in it to the Customer worldwide and for the full term of those rights. The Provider keeps its pre-existing tools and grants the Customer a perpetual licence to use them as part of the work.",
          modelComment: 'We are paying for custom work and need to own it. Your existing tools stay yours, with a licence for us to use them. The assignment states territory and term because section 19 of the Copyright Act otherwise presumes India only and five years.' } },
      { id: 'subcontract', title: 'Subcontractors',
        text: "The Provider may use subcontractors with the Customer's prior written consent, and remains responsible for everything they do.",
        clean: 'Consent plus full responsibility is the position you would have asked for.' },
      { id: 'suspend', title: 'Suspension of services',
        text: 'The Provider may suspend the services immediately and without notice if it considers that the Customer has breached this Agreement or if any invoice is unpaid.',
        issue: { severity: 'high',
          risk: 'Orders could stop on a busy day because of one disputed invoice, or because the Provider merely thinks there is a breach.',
          strike: { credit: 0.8, note: 'A good outcome if they accept it. Most providers will insist on some right to suspend for non-payment, so notice and a real default is the usual landing point.' },
          checks: [
            { label: 'Written notice and time to fix come first', w: 2, strip: [/(?:immediately and )?without notice/],
              present: [/(?:day|week)s?'?[^.]{0,40}(?:notice|written|to (?:pay|fix|cure|remedy))/i, /(?:notice|notif)[^.]{0,80}(?:day|week)/i] },
            { label: 'Only for undisputed overdue sums or a real, serious breach', w: 2, present: [/undisputed|not (?:in )?disputed?|not (?:been )?disputed|overdue|material(?:ly)? breach|materially/i], absent: [/if it considers/i, /any invoice is unpaid/i] },
          ],
          why: [/notice|warning/i, /disput/i, /business|operation|orders|critical|depend/i, /subjective|considers|opinion/i],
          model: 'The Provider may suspend the services if an undisputed invoice is more than thirty (30) days overdue and the Customer does not pay it within fifteen (15) days of a written notice.',
          modelComment: 'Our orders run on this software, so a sudden stop would harm the business. We accept suspension for overdue undisputed invoices after 15 days of written notice.' } },
      { id: 'data', title: 'Customer data',
        text: "The Provider may use, copy and share the Customer's data, including personal data of its customers, for the Provider's own business purposes, and may keep it after this Agreement ends.",
        issue: { severity: 'critical',
          risk: "Kelvora's customers trusted Kelvora with their data, not Ostravel. Kelvora would answer for whatever Ostravel does with it.",
          strike: { credit: 0.35, note: 'The permission is gone, but now nothing controls how the data is used, protected or returned.' },
          checks: [
            { label: 'Data is used only to provide the services', w: 3, absent: [/own business purposes/i, /provider may (?:use, copy and )?share/i],
              present: [/(?:only|solely|exclusively|except|no other|other than)[^.]{0,120}(?:provid|perform|services|deliver|agreement|instruct|purpose)/i, /(?:shall|may|will) not[^.]{0,80}(?:other|own) (?:business )?purpose/i] },
            { label: 'Data is returned or deleted at the end', w: 1, present: [/return|delet|destroy|eras/i], absent: [/may keep it after/i] },
            { label: 'Data is kept secure', w: 1, present: [/secur|safeguard|protect|confidential|data protection law|applicable law/i] }
          ],
          why: [/personal data|customers' data|customer data|privacy|dpdp/i, /only|solely|purpose|own business/i, /return|delet|keep|retain/i, /responsib|liable|law|complian/i],
          model: "The Provider may use the Customer's data, including personal data of its customers, only to provide the services and on the Customer's instructions. The Provider shall keep it secure and shall return or delete it when this Agreement ends.",
          modelComment: "This is our customers' personal data and we are responsible for it. The Provider may use it only to run the service, must keep it secure, and must return or delete it at the end." } },
      { id: 'warranty', title: 'Quality of services',
        text: 'The services are provided "as is" and the Provider gives no promise about their quality, performance or fitness for any purpose.',
        issue: { severity: 'high',
          risk: 'If the software does not work, Kelvora has no contract promise to point to.',
          strike: { credit: 0.4, note: 'Better than leaving it in, but you still have no positive promise of quality to enforce.' },
          checks: [
            { label: 'The "as is" wording is removed', w: 1, absent: [/as[- ]is/i, /gives no (?:promise|warranty)/i] },
            { label: 'The Provider promises a standard of work', w: 2, present: [/(?:warrant|represent|shall|will|promise|guarantee)[^.]{0,120}(?:skill|care|professional|industry|workmanlike|conform|match|meet|accordance|specification|statement of work|free (?:from|of))/i] },
            { label: 'Defects are fixed at no cost', w: 1, present: [/re-?perform|correct|\bfix\b|remed|repair|rectif|refund|make good/i] }
          ],
          why: [/quality|standard|skill|professional/i, /paying|\bpay\b|fees/i, /defect|bug|fix|work(?:s|ing)?\b|fail/i, /as[- ]is/i],
          model: 'The Provider warrants that the services will be performed with reasonable skill and care and that the software will meet the statement of work. The Provider shall fix, at no cost, any defect reported within ninety (90) days of delivery.',
          modelComment: 'We cannot pay for custom software with no promise that it works. We propose the usual standard of reasonable skill and care, and a 90-day period for fixing defects.' } },
      { id: 'confidential', title: 'Confidentiality',
        text: "Each party shall keep the other party's confidential information secret, use it only for this Agreement, and share it only with people who need it and are bound to protect it.",
        clean: 'Mutual, limited to need-to-know, and tied to the Agreement. Nothing to fix.' },
      { id: 'liability', title: 'Limit of liability',
        text: "The Provider's total liability under this Agreement shall not exceed the fees paid in the month before the claim, whatever the cause, including breach of confidentiality, loss of data and wilful misconduct.",
        issue: { severity: 'critical',
          risk: 'One month of fees would not cover a data breach, and the cap even protects deliberate wrongdoing.',
          strike: { credit: 0.6, note: 'Legally strong for the Customer, but no provider will accept unlimited liability for everything. The brief gives you a deal that can close.' },
          checks: [
            { label: 'The cap is at least 12 months of fees', w: 2, present: [/(?:twelve|\b12\b|eighteen|\b18\b|twenty-?four|\b24\b)[^.]{0,16}months?/i, /(?:annual|yearly|one year'?s?|a year'?s?|previous year|preceding year)/i, /(?:two|three|\b[2-9]|\b1\.5|\b150)[^.]{0,12}(?:times|x\b|%)/i], absent: [/in the month before/i] },
            { label: 'Confidentiality, data and deliberate wrongdoing sit outside the cap', w: 2, strip: [/whatever the cause, including[^.]*/],
              present: [/(?:not apply|except|exclud|unlimited|does not limit|not limit|other than|nothing|outside|uncapped|carve)[^.]{0,220}(?:confidential|data|wil?lful|fraud|misconduct)/i, /(?:confidential|data|wil?lful|fraud|misconduct)[^.]{0,160}(?:unlimited|uncapped|not (?:be )?(?:subject|limited|capped)|excluded)/i] }
          ],
          why: [/low|small|inadequate|not (?:enough|cover)|one month|a month/i, /data|confidential|breach/i, /wil?lful|deliberate|fraud|misconduct/i, /12|twelve|market|standard/i],
          model: "The Provider's total liability under this Agreement shall not exceed the fees paid or payable in the twelve (12) months before the claim. This limit does not apply to breach of confidentiality, loss of data, fraud or wilful misconduct.",
          modelComment: 'One month of fees does not reflect the risk. We accept a cap of 12 months of fees, but confidentiality, data loss and deliberate wrongdoing must sit outside it.' } },
      { id: 'force', title: 'Events outside control',
        text: 'Neither party is liable for delay caused by events beyond its reasonable control, provided that it tells the other party promptly and takes reasonable steps to limit the effect.',
        clean: 'It is mutual, and the duty to notify and limit the effect keeps it fair.' },
      { id: 'renewal', title: 'Term and renewal',
        text: 'This Agreement starts on its date, continues for three (3) years, and renews automatically for further periods of three (3) years unless the Customer gives notice at least one hundred and eighty (180) days before the end.',
        issue: { severity: 'medium',
          risk: 'Miss one date six months early and Kelvora is tied in for three more years.',
          strike: { credit: 0, note: 'The Agreement needs a term. Fix the renewal and keep the clause.' },
          checks: [
            { label: 'Renewal is by agreement, or for a short period', w: 2, present: [/(?:mutual|both parties|parties agree|written agreement|agreed in writing|only if)/i, /(?:further|successive|additional|renew\w*)[^.]{0,60}(?:one \(?1?\)? ?-?year|one year|1 year|twelve|\b12\b|one-year|month)/i], half: [/shall not renew|no automatic renewal/i] },
            { label: 'The notice period is 90 days or less, or not needed', w: 1, absent: [/one hundred and eighty|\b180\b|\b1[0-7]\d\)? days/i] }
          ],
          why: [/automatic|auto-?renew|renew/i, /180|six months|notice/i, /lock|tied|long|three (?:more )?years|flexib/i],
          model: 'This Agreement starts on its date, continues for three (3) years, and may be renewed for further periods of one (1) year if both parties agree in writing before the end.',
          modelComment: 'An automatic three-year renewal with 180 days of notice is too easy to miss. We propose one-year renewals agreed in writing.' } },
      { id: 'termination', title: 'Termination',
        text: "The Provider may terminate this Agreement at any time on seven (7) days' notice. The Customer may not terminate before the end of the term for any reason.",
        issue: { severity: 'high',
          risk: 'The Provider can walk away in a week while Kelvora is locked in even if the service fails.',
          strike: { credit: 0.3, note: 'This removes the imbalance, but leaves Kelvora without a clear right to leave. Write the exit you need.' },
          checks: [
            { label: 'The Customer can also terminate', w: 2, absent: [/customer may not terminate/i], present: [/(?:either|each|both) part(?:y|ies)[^.]{0,60}(?:terminate|end)/i, /customer may[^.]{0,40}(?:terminate|end)/i] },
            { label: 'Either side can end it for a serious breach that is not fixed', w: 1, present: [/breach|default|fail(?:s|ure)|insolven/i] },
            { label: 'The Provider must give a workable notice period', w: 1, absent: [/seven|\b7\b|at any time on/i] }
          ],
          why: [/one[- ]sided|mutual|both|equal|balance/i, /lock|exit|leave|way out/i, /7|seven|notice|replace/i, /breach|fail/i],
          model: "Either party may terminate this Agreement if the other commits a material breach and does not fix it within thirty (30) days of written notice. The Customer may also terminate for any reason on sixty (60) days' written notice.",
          modelComment: 'Termination rights should work for both sides. We propose mutual termination for unremedied material breach, and an exit for us on 60 days of notice so that we are not locked in.' } },
      { id: 'law', title: 'Governing law and courts',
        text: 'This Agreement is governed by the laws of India, and the courts at Bengaluru shall have exclusive jurisdiction.',
        clean: 'The client has already accepted Indian law and Bengaluru courts.' }
    ],
    missing: [
      { id: 'exit', title: 'Missing: help on exit', severity: 'high', need: 2, alsoIn: ['termination'],
        juniorHint: 'The brief asks for something this draft never mentions. Add it here.',
        risk: 'The brief asks for help in moving to another provider. The draft says nothing, so Kelvora could lose its data and its software on the last day.',
        gate: [/\bshall\b|\bwill\b|\bmust\b|agrees to/i],
        gateNote: 'Your wording mentions these items but does not oblige the Provider to do anything.',
        checks: [
          { label: 'The Provider must help with the move', w: 2, present: [/transition|hand-?\s?over|migrat|assist|cooperat|exit support|new provider|replacement provider|another provider/i] },
          { label: "The Customer's data is handed back in a usable form", w: 1, present: [/data[^.]{0,120}(?:return|format|export|copy|usable|deliver)|(?:return|export|copy|hand|deliver|provide)\w*[^.]{0,80}data/i] },
          { label: 'It covers the source code or documents', w: 1, present: [/source code|\bcode\b|documentation|documents|credentials|passwords|access details/i] },
          { label: 'It lasts for a stated period', w: 1, present: [/\b(?:days?|weeks?|months?)\b/i] }
        ],
        why: [/exit|transition|hand-?over|migrat|move|leav/i, /continu|disrupt|operation|orders/i, /data|code/i, /missing|silent|does not/i],
        model: "When this Agreement ends for any reason, the Provider shall, for up to ninety (90) days and at its usual rates, help the Customer move the services to a new provider, and shall hand over the Customer's data in a commonly used format together with the source code and documentation.",
        modelComment: 'The draft is silent on exit. Our orders depend on this software, so we need up to 90 days of paid help, and our data, code and documents, when the Agreement ends.' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports[ex.id] = ex; else (root.VBExercises = root.VBExercises || {})[ex.id] = ex;
})(this);
/* Exercise: employment agreement on the employer's paper, acting for the Employee. People, companies and facts are invented.
   Law checked on 31 Dec 2026: Indian Contract Act 1872 ss.27, 74; Copyright Act 1957 s.17; Code on Wages 2019 s.17;
   2025 INSC 691 (service bond); 2024 INSC 857 (one-sided arbitrator appointment). */
(function (root) {
  'use strict';
  var ex = {
    id: 'employment-employee-01', doc: 'Employment Agreement', short: 'Employment',
    title: 'Employment agreement, acting for the Employee',
    facts: { Industry: 'Consumer technology', Law: 'India', 'Your side': 'Employee' },
    story: 'Ira Venkat has an offer to join Halvonix Labs in Bengaluru as a senior product designer. She has asked you to check the contract before she signs.',
    brief: [
      'She was offered a fixed salary of INR 24,00,000 and 3 months of probation, in Bengaluru.',
      'The company promised a joining bonus of INR 2,00,000 by email, payable with the first salary.',
      'She can give up to 3 months of notice, if the company gives the same.',
      'She illustrates children\'s books at weekends and wants to keep those rights.',
      'She will not accept limits on where she works after she leaves.',
      'Repaying real training costs is fair. A penalty is not.'
    ],
    parties: 'This Employment Agreement is made between Halvonix Labs Private Limited (the "Company") and Ira Venkat (the "Employee").',
    clauses: [
      { id: 'role', title: 'Role',
        text: 'The Company employs the Employee as Senior Product Designer, based in Bengaluru, reporting to the Head of Design.',
        clean: 'Role, place and reporting line are clear and match the offer.' },
      { id: 'salary', title: 'Salary',
        text: 'The Company shall pay the Employee a gross annual salary of INR 24,00,000 in equal monthly instalments, within seven days after the end of each month, subject to deductions required by law.',
        clean: 'The amount matches the brief and only lawful deductions are allowed. The timing also follows section 17 of the Code on Wages, 2019.' },
      { id: 'probation', title: 'Probation',
        text: "The first three (3) months are a probation period, during which either party may end the employment on fifteen (15) days' written notice.",
        clean: 'Short and equal for both sides, and the client is happy with it.' },
      { id: 'changes', title: 'Changes to terms',
        text: "The Company may change the Employee's role, salary and place of work at any time without the Employee's consent.",
        issue: { severity: 'high',
          risk: 'The Company could cut her salary or move her to another city the week after she joins.',
          strike: { credit: 0.85, note: 'Good answer. The agreed terms then stay fixed unless both sides agree to change them.' },
          checks: [
            { label: 'Changes need her agreement', w: 3, strip: [/without the employee's (?:prior )?(?:written )?consent/],
              present: [/(?:with|only|unless|subject to|agree|obtain)[^.]{0,80}(?:consent|agree(?:ment|s)?|approval)/i, /mutual|both parties|employee's (?:prior )?(?:written )?(?:consent|agreement|approval)/i], absent: [/without the employee's/i] },
            { label: 'It cannot happen at any time without notice or in writing', w: 1, absent: [/at any time without/i], present: [/writ|notice/i] }
          ],
          why: [/consent|agree/i, /salary|pay|role|location|relocat|place/i, /unilateral|one[- ]sided|certain|secur/i],
          model: "The Company may change the Employee's role, salary or place of work only with the Employee's written consent.",
          modelComment: 'Role, salary and location are the main reasons for accepting the offer. Any change to them should need written consent.' } },
      { id: 'notice', title: 'Ending employment',
        text: "After probation, the Company may end the employment at any time without notice. The Employee shall give six (6) months' written notice and shall not be released earlier.",
        issue: { severity: 'high',
          risk: 'She can lose her job in a day, but needs half a year to leave. Few new employers will wait that long.',
          strike: { credit: 0.2, note: 'With no notice clause, both sides are left arguing about what is reasonable. State the period.' },
          checks: [
            { label: 'The Company also gives notice', w: 2, strip: [/without (?:any )?notice/],
              present: [/(?:either|each|both) part(?:y|ies)[^.]{0,100}notice/i, /company[^.]{0,100}(?:notice|salary in lieu|pay in lieu)/i], absent: [/company may end the employment at any time without notice/i] },
            { label: 'Her notice is 3 months or less', w: 2, maxYears: 0.25, halfYears: 0.34 }
          ],
          why: [/equal|same|mutual|both|one[- ]sided|balance/i, /six|6 months|long/i, /new (?:job|employer|role)|leave|resign/i, /notice/i],
          model: "After probation, either party may end the employment by giving two (2) months' written notice, or salary in place of notice. The Company may end it without notice only for proven serious misconduct.",
          modelComment: 'Notice should be equal. Six months from the employee and none from the Company is not balanced. We propose two months for both sides, with an exception for serious misconduct.' } },
      { id: 'bond', title: 'Early exit payment',
        text: 'If the Employee leaves within three (3) years for any reason, the Employee shall pay the Company INR 10,00,000 as a penalty.',
        issue: { severity: 'critical',
          risk: "A flat penalty with no link to any cost, payable even if the Company pushes her out. Section 74 of the Indian Contract Act limits recovery to reasonable compensation. Do not assume every bond fails: the Supreme Court upheld a bank's service bond in Vijaya Bank v. Prashant B. Narnaware (2025 INSC 691).",
          strike: { credit: 1, note: 'Correct. The brief rejects penalties, so deleting it is a clean opening position.' },
          checks: [
            { label: 'Only real training costs can be recovered', w: 2, absent: [/penalty/i, /INR \d\d,00,000|\d\d lakh/i], present: [/(?:actual|proven|documented|reasonable|real|direct)[^.]{0,70}(?:cost|expense|training|spent)/i, /training[^.]{0,30}(?:cost|expense|fee)/i], half: [/training/i] },
            { label: 'It lasts 1 year or less, or reduces over time', w: 1, any: [{ maxYears: 1 }, { present: [/pro[- ]?rata|reduc|proportion|declin/i] }] },
            { label: 'It applies only if she resigns', w: 1, present: [/resign|voluntar/i, /not (?:apply|payable)[^.]{0,100}(?:company|terminat|redundan)/i], absent: [/for any reason/i] }
          ],
          why: [/penalt|section 74|\bs\.? ?74\b/i, /actual|real|training|cost|loss/i, /any reason|resign|terminat/i, /10,00,000|10 lakh|excessive|disproportion/i],
          model: '',
          modelComment: 'This is a penalty with no link to any cost the Company has incurred, and section 74 of the Indian Contract Act allows only reasonable compensation. Please delete it. If the Company funds specific training, we can agree to repay the actual cost on a reducing basis.' } },
      { id: 'ip', title: 'Ownership of work',
        text: 'All inventions, designs and other work that the Employee creates during the employment, whether or not related to the Company and whether or not created in her own time, shall belong to the Company.',
        issue: { severity: 'high',
          risk: "The Company would own the children's books she illustrates at weekends.",
          strike: { credit: 0.5, note: 'Under section 17 of the Copyright Act the employer usually owns work made in the course of employment, so she loses little. The Company will still want a clause, and her own work deserves clear words.' },
          checks: [
            { label: 'Limited to work done for the job', w: 2, strip: [/whether or not related to the company/, /that the employee creates during the employment/],
              present: [/(?:in the course of|related to|relating to|as part of|scope of|for the company|duties|using the company|in performing)/i], absent: [/whether or not created in her own time/i] },
            { label: 'Her personal and earlier work stays hers', w: 2, strip: [/whether or not related to the company/, /whether or not created in her own time/],
              present: [/(?:personal|own time|prior|before|pre-?existing|outside|unrelated|illustrat|not related|weekend)[^.]{0,140}(?:belong|remain|retain|exclud|not|hers|employee)/i, /(?:exclud|except|not (?:include|apply|cover|extend)|retain|remain|keep)\w*[^.]{0,140}(?:personal|own time|prior|before|pre-?existing|outside|unrelated|illustrat|not related|weekend)/i] }
          ],
          why: [/personal|own time|weekend|illustrat|book/i, /related|course of|duties|job|role/i, /broad|wide|too far/i],
          model: 'All inventions, designs and other work that the Employee creates in the course of her duties shall belong to the Company. Work that she creates in her own time, without Company resources and unrelated to its business, including her book illustrations, belongs to the Employee.',
          modelComment: 'The Company should own work done for the job. The Employee also illustrates books in her own time, which has nothing to do with the business, so we have limited the clause and recorded that exception.' } },
      { id: 'confidential', title: 'Confidentiality',
        text: "The Employee shall keep the Company's confidential information secret during and after employment, except where it is public or the law requires disclosure.",
        clean: "A normal duty with the right exceptions. Protecting real secrets after employment is not the same as stopping someone from working." },
      { id: 'compete', title: 'After employment',
        text: 'For two (2) years after the employment ends, the Employee shall not work for or advise any business in India that competes with the Company.',
        issue: { severity: 'critical',
          risk: 'She would be shut out of her own industry for two years. Section 27 of the Indian Contract Act makes such restraints void after employment ends, but the clause can still scare off a new employer.',
          strike: { credit: 1, note: 'Correct. Delete it. The confidentiality clause already protects what the Company can fairly protect.' },
          checks: [
            { label: 'The bar on working for competitors after leaving is gone', w: 1, absent: [/shall not[^.;]{0,60}(?:work|advise|join|be employed|compete|engage|provide|consult)/i], unless: [/(?:during|while)[^.]{0,30}(?:the )?employ(?:ment|ed)/i] }
          ],
          why: [/section 27|\bs\.? ?27\b|restraint/i, /livelihood|career|industry|profession|work/i, /confidential/i, /void|enforce/i],
          model: '',
          modelComment: 'A restriction on work after employment is void under section 27 of the Indian Contract Act and would block her career. The confidentiality clause already protects the Company. Please accept the deletion.' } },
      { id: 'leave', title: 'Leave',
        text: "The Employee is entitled to paid leave and holidays under the Company's leave policy, and never to less than the law requires.",
        clean: 'The last words set the legal minimum as a floor, so the policy cannot take it away.' },
      { id: 'final', title: 'Final payment',
        text: "When the employment ends, the Company may hold back the Employee's final salary for up to ninety (90) days until it is satisfied that all dues are settled.",
        issue: { severity: 'high',
          risk: 'Section 17 of the Code on Wages, 2019 requires wages to be paid within two working days when an employee leaves. Ninety days at the Company\'s discretion is far outside that.',
          strike: { credit: 0.6, note: 'The legal deadline then applies on its own. Stating it in the contract avoids an argument later.' },
          checks: [
            { label: 'Paid within the legal time limit', w: 2, present: [/(?:two|\b2\b)[^.]{0,8}(?:working )?days/i, /code on wages/i, /(?:within|by)[^.]{0,40}(?:time|period|deadline|limit)[^.]{0,40}law/i, /as (?:required|prescribed) by (?:applicable )?law/i], absent: [/ninety|\b90\b|sixty|\b60\b|forty-five|\b45\b/i], half: [/(?:seven|\b7\b|\bten\b|\b10\b|fifteen|\b15\b|thirty|\b30\b)[^.]{0,10}days/i] },
            { label: 'No open right to hold money back', w: 2, absent: [/hold back|withh[eo]ld|until it is satisfied/i], unless: [/(?:not|no right to) (?:be )?(?:hold back|withh[eo]ld)|(?:only|except)[^.]{0,60}(?:permitted|allowed|required) by law/i] }
          ],
          why: [/code on wages|section 17|\blaw\b|legal|statut/i, /two|2 (?:working )?days|90|ninety|delay/i, /earned|salary|wages/i, /discretion|satisf/i],
          model: "When the employment ends, the Company shall pay the Employee's final salary within two (2) working days, subject only to deductions permitted by law.",
          modelComment: 'Section 17 of the Code on Wages, 2019 requires payment within two working days of leaving. We have replaced the 90-day holdback to match the law.' } },
      { id: 'data', title: 'Personal data',
        text: "The Company may use the Employee's personal data to manage the employment and to meet its legal duties, and shall keep it secure.",
        clean: 'Limited to running the employment and legal duties, with a promise of security.' },
      { id: 'outside', title: 'Other work',
        text: 'During the employment, the Employee shall not take other paid work without written consent, which the Company shall not unreasonably refuse.',
        clean: 'Limits during employment are normal, and consent cannot be refused without good reason. Advise her to ask for written consent for the book work on day one.' },
      { id: 'disputes', title: 'Disputes',
        text: 'Any dispute shall be decided by a sole arbitrator chosen by the Company, whose decision is final.',
        issue: { severity: 'high',
          risk: 'One side should not choose the judge. The Supreme Court held in 2024 INSC 857 that equal treatment of the parties applies when arbitrators are appointed, so this clause is easy to attack.',
          strike: { credit: 0.8, note: 'Fine. Disputes then go to the courts and authorities that already have jurisdiction.' },
          checks: [
            { label: 'The Company cannot choose the arbitrator alone', w: 2, absent: [/(?:chosen|appointed|selected|nominated) (?:solely |only )?by the company/i], unless: [/by the company and the employee/i] },
            { label: 'A neutral route replaces it', w: 1, present: [/mutual|jointly|both parties|agreed|\bcourts?\b|institution|neutral|independent/i] }
          ],
          why: [/neutral|independent|impartial|bias|fair/i, /chos|choose|appoint|select/i, /both|joint|equal|one[- ]sided|unilateral/i, /court/i],
          model: 'Any dispute shall be decided by the courts at Bengaluru.',
          modelComment: 'An arbitrator chosen by one side is not neutral, and Indian courts do not accept one-sided appointment. We propose the courts at Bengaluru, or an arbitrator chosen jointly.' } }
    ],
    missing: [
      { id: 'bonus', title: 'Missing: the joining bonus', severity: 'high', need: 2, alsoIn: ['salary'],
        juniorHint: 'Compare the draft with the brief. Something the Company promised is not in it. Add it here.',
        risk: 'The bonus was promised by email but is not in the contract. If it is not written in, it becomes hard to claim.',
        gate: [/(?:shall|will|must|agrees to) (?:also )?(?:pay|receive|be paid)|is entitled|payable|\bpays\b|be paid/i],
        gateNote: 'Your wording mentions the bonus but does not oblige the Company to pay it.',
        checks: [
          { label: 'The joining bonus is named', w: 1, present: [/bonus/i] },
          { label: 'The amount is stated', w: 2, lit: ['2,00,000', '200000', '2 lakh', 'two lakh'] },
          { label: 'The payment date is stated', w: 1, present: [/first (?:month|salary|pay)|within [^.]{0,30}(?:day|month)|on (?:the )?(?:date of )?joining|on her (?:start|joining)|with (?:the|her) first/i] }
        ],
        why: [/promis|email|offer|agreed/i, /missing|omit|not (?:in|includ)|left out/i, /bonus/i],
        model: 'The Company shall pay the Employee a joining bonus of INR 2,00,000 with her first monthly salary.',
        modelComment: 'The joining bonus of INR 2,00,000 was agreed by email but is not in the draft. We have added it so that the contract is complete.' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports[ex.id] = ex; else (root.VBExercises = root.VBExercises || {})[ex.id] = ex;
})(this);
/* Exercise: consultancy agreement on the client's paper, acting for the Consultant. People, companies and facts are invented.
   Law checked on 31 Dec 2026: MSMED Act 2006 s.15; Copyright Act 1957 s.19; Indian Contract Act 1872 s.27. */
(function (root) {
  'use strict';
  var ex = {
    id: 'consultancy-consultant-01', doc: 'Consultancy Agreement', short: 'Consultancy',
    title: 'Consultancy agreement, acting for the Consultant',
    facts: { Industry: 'Health technology', Law: 'India', 'Your side': 'Consultant' },
    story: 'Anvi Raghuram is an independent user-research consultant, registered as a micro enterprise. Torvella Health wants her for a three-month project and has sent its own agreement.',
    brief: [
      'She needs payment within 30 days, and never later than 45.',
      'Two rounds of changes are included. More work means more fees.',
      'The client can own the final work after paying. Her own templates and methods stay hers.',
      'She has other clients in healthcare and will not give them up.',
      'She accepts liability for her own mistakes, up to the fees she is paid.',
      'The last project slipped because the client sent its material late. Protect her dates this time.',
      'Delhi courts are fine.'
    ],
    parties: 'This Consultancy Agreement is made between Torvella Health Private Limited (the "Client") and Anvi Raghuram (the "Consultant").',
    clauses: [
      { id: 'services', title: 'Services',
        text: 'The Consultant shall carry out the user-research project described in Schedule 1, by the dates set out there.',
        clean: 'Scope and dates sit in a schedule, which is clear and easy to enforce.' },
      { id: 'pay', title: 'Fees and payment',
        text: 'The Client shall pay each invoice within one hundred and twenty (120) days of receiving it, once the Client is fully satisfied with the work.',
        issue: { severity: 'critical',
          risk: 'She finances the Client for four months, and payment depends on its mood. Section 15 of the MSMED Act, 2006 does not allow a buyer to agree more than 45 days from acceptance with a micro or small enterprise.',
          strike: { credit: 0, note: 'She needs a payment clause. Fix the time and the condition.' },
          checks: [
            { label: 'Payment within 45 days', w: 2, maxYears: 0.1234, halfYears: 0.165, absent: [/one hundred and twenty|\b120\b/i] },
            { label: 'Payment does not depend on the Client being satisfied', w: 2, absent: [/satisfied|satisfaction/i, /sole discretion/i] }
          ],
          why: [/msme|45|forty-five|section 15/i, /cash|120|four months|long|late/i, /satisf|subjective|objective|discretion/i],
          model: 'The Client shall pay each invoice within thirty (30) days of receiving it. Work is accepted when it meets the description in Schedule 1.',
          modelComment: 'The Consultant is a registered micro enterprise, and section 15 of the MSMED Act does not allow more than 45 days. We propose 30 days, with acceptance tested against Schedule 1 and not personal satisfaction.' } },
      { id: 'expenses', title: 'Expenses',
        text: 'The Client shall reimburse reasonable travel and research expenses that it has approved in advance, against receipts.',
        clean: 'Prior approval and receipts are normal, and she gets her costs back.' },
      { id: 'revisions', title: 'Changes to the work',
        text: 'The Consultant shall make as many changes to the work as the Client requests, at no extra charge.',
        issue: { severity: 'medium',
          risk: 'A fixed fee with unlimited changes means the hourly rate falls every week.',
          strike: { credit: 0.6, note: 'It removes the open promise, but the number of included rounds is now unclear. State it.' },
          checks: [
            { label: 'The number of included rounds is limited', w: 2, present: [/(?:\bone\b|\btwo\b|\bthree\b|\b[123]\b)[^.]{0,24}(?:rounds?|revisions?|sets?|changes)/i], absent: [/as many/i] },
            { label: 'Further changes are paid', w: 1, strip: [/at no extra charge/], present: [/(?:additional|further|extra|beyond|more|any other)[^.]{0,120}(?:charge|rate|fee|bill|paid|pay|cost)/i] }
          ],
          why: [/scope|unlimited|open-ended|endless|as many/i, /fee|time|cost|paid/i, /two|round/i],
          model: 'The Consultant shall make up to two (2) rounds of changes to the work at no extra charge. Further changes shall be paid at a rate agreed in writing before the work starts.',
          modelComment: 'The fee covers a defined scope. We have included two rounds of changes, and further work is charged at an agreed rate.' } },
      { id: 'ip', title: 'Ownership of work',
        text: "All rights in the work, and in the Consultant's existing methods, templates and tools, pass to the Client as soon as the work is created, whether or not the Client has paid.",
        issue: { severity: 'critical',
          risk: 'She would lose the templates she uses for every client, and her only leverage if the Client does not pay.',
          strike: { credit: 0.4, note: 'She would keep her rights, since section 19 of the Copyright Act needs a signed written assignment. But the brief says the Client can own the final work, so it will put the clause back.' },
          checks: [
            { label: 'Rights pass only on payment', w: 2, strip: [/whether or not the client has paid/, /as soon as the work is created/],
              present: [/(?:\bon\b|upon|after|once|when|subject to|until|receipt|conditional)[^.]{0,60}(?:pay|paid)/i], absent: [/whether or not the client has paid/i] },
            { label: 'Her existing methods, templates and tools stay hers', w: 2, absent: [/and in the consultant's existing/i],
              present: [/consultant[^.]{0,80}(?:retain|keep|\bowns?\b|belong|remain)/i, /(?:existing|own|pre-?existing)[^.]{0,80}(?:remain|belong|retain|exclud|not (?:pass|transfer|includ)|stay)/i, /(?:except|exclud|other than|not includ)\w*[^.]{0,80}(?:existing|methods|templates|tools)/i] }
          ],
          why: [/paid|payment|pay/i, /template|method|tool|existing|pre-existing/i, /licen[cs]e|other clients|reuse/i],
          model: "All rights in the final work pass to the Client when the Client has paid for it in full. The Consultant keeps her existing methods, templates and tools, and gives the Client a licence to use them as part of the work.",
          modelComment: 'The Client will own the final work once it is paid for. The existing templates and methods are used for all clients, so they stay with the Consultant, with a licence for the Client.' } },
      { id: 'status', title: 'Independent status',
        text: 'The Consultant is an independent contractor and not an employee, decides how the work is done, and is responsible for her own taxes.',
        clean: 'This describes a true consultant and leaves her in control of how she works.' },
      { id: 'exclusive', title: 'Exclusivity',
        text: 'During this Agreement and for one (1) year after it ends, the Consultant shall not work for any other business in the healthcare sector.',
        issue: { severity: 'critical',
          risk: 'She would lose her other healthcare clients for a three-month project. The part that runs after the Agreement also falls foul of section 27 of the Indian Contract Act.',
          strike: { credit: 1, note: "Correct. The confidentiality clause already protects the Client's real interest." },
          checks: [
            { label: 'She is free to work for other healthcare clients', w: 1, absent: [/shall not[^.;]{0,60}(?:work|provide|serve|advise|engage|accept|consult|compete)/i], half: [/(?:named|listed|specified|direct competitor)/i] }
          ],
          why: [/other clients|existing clients|livelihood|independent/i, /section 27|\bs\.? ?27\b|restraint/i, /confidential/i, /exclusiv|sector|healthcare/i],
          model: '',
          modelComment: 'The Consultant is independent and already serves other healthcare clients. The confidentiality clause protects the Client, and a restriction after the project is a restraint of trade under section 27 of the Indian Contract Act. Please accept the deletion.' } },
      { id: 'confidential', title: 'Confidentiality',
        text: "Each party shall keep the other party's confidential information secret and use it only for this project.",
        clean: 'Mutual and limited to the project. It is also your best argument against the exclusivity clause.' },
      { id: 'quality', title: 'Standard of work',
        text: 'The Consultant shall carry out the services with reasonable skill and care.',
        clean: 'A fair professional standard. It does not promise a business result.' },
      { id: 'indemnity', title: 'Indemnity',
        text: "The Consultant shall indemnify the Client against every loss it suffers in connection with the project, without any limit, including losses caused by the Client's own instructions.",
        issue: { severity: 'critical',
          risk: "An individual carrying unlimited risk for a company, including for the company's own mistakes.",
          strike: { credit: 0.75, note: "A fair first position. Offering capped liability for her own mistakes, as the brief allows, will close faster." },
          checks: [
            { label: 'Only for losses caused by her own breach or fault', w: 2, strip: [/including losses caused by the client's own instructions/],
              present: [/breach|default|negligen|wil?lful|misconduct|\bfault\b|mistake|caused by the consultant/i], absent: [/including losses caused by the client's/i] },
            { label: 'Liability is capped', w: 2, strip: [/without (?:any )?limit/], present: [/not exceed|\bcap(?:ped)?\b|\blimited to\b|\bmaximum\b|\bup to\b|(?:no|not) more than/i], absent: [/without any limit|unlimited/i] }
          ],
          why: [/unlimited|uncapped|\bcap\b|capped|limit/i, /own (?:mistake|breach|fault|instruct)|fault|breach|control/i, /fees|proportion|individual/i],
          model: "The Consultant shall indemnify the Client against direct losses caused by her breach of this Agreement, up to the total fees paid to her under it. She is not liable for losses caused by the Client's instructions.",
          modelComment: "The Consultant accepts responsibility for her own breach. Unlimited liability, including for the Client's own instructions, is out of proportion to the fee. We propose direct losses, capped at the fees paid." } },
      { id: 'portfolio', title: 'Use of name',
        text: "The Consultant may name the Client in her portfolio only with the Client's written consent.",
        clean: 'A small and common request. Do not spend goodwill here.' },
      { id: 'end', title: 'Ending the project',
        text: 'The Client may end this Agreement at any time without notice, and no fee is payable for work that the Client has not finally approved.',
        issue: { severity: 'high',
          risk: 'The Client could cancel one day before approval and pay nothing for months of work.',
          strike: { credit: 0.25, note: 'The danger goes, but she still has no clear right to be paid if the project stops early.' },
          checks: [
            { label: 'She is paid for work done up to the end date', w: 2, strip: [/no fee is payable for work that the client has not finally approved/],
              present: [/(?:pay|paid|fee)[^.]{0,140}(?:work (?:done|performed|completed|carried)|done|performed|completed|up to|until|pro[- ]?rata)/i, /(?:work (?:done|performed|completed)|up to the|until the)[^.]{0,120}(?:pay|paid|fee)/i], absent: [/no fee is payable/i] },
            { label: 'Notice is required', w: 1, strip: [/without (?:any )?notice/], present: [/notice/i], absent: [/without notice/i] },
            { label: 'She can also end it', w: 1, present: [/(?:either|each|both) part(?:y|ies)/i, /consultant may/i] }
          ],
          why: [/work (?:done|completed|performed)|already done|up to/i, /notice|plan/i, /pay|paid|fee/i, /mutual|both|equal|one[- ]sided/i],
          model: "Either party may end this Agreement on fifteen (15) days' written notice. The Client shall pay for all work done and approved expenses up to the date it ends.",
          modelComment: 'Work already done should be paid for even if the project stops. We propose 15 days of notice from either side and payment up to the end date.' } },
      { id: 'law', title: 'Governing law and courts',
        text: 'This Agreement is governed by the laws of India, and the courts at Delhi shall have exclusive jurisdiction.',
        clean: 'The client is fine with Delhi, so accept it.' }
    ],
    missing: [
      { id: 'inputs', title: 'Missing: what happens if the Client is late', severity: 'high', need: 2, alsoIn: ['services'],
        juniorHint: 'One line of the brief is not answered anywhere in this draft. Add a clause for it here.',
        risk: 'The dates in Schedule 1 bind only her. If the Client sends its material late again, she is the one in breach.',
        gate: [/\bshall\b|\bwill\b|\bmust\b|(?:is|are|be) extended/i],
        gateNote: 'Your wording mentions late material but does not say what follows from it.',
        checks: [
          { label: 'The Client must give its material and feedback on time', w: 1, present: [/client[^.]{0,120}(?:provide|supply|give|deliver|send|material|input|feedback|information|approval|delay|late)/i] },
          { label: 'Her dates move if the Client is late', w: 2, present: [/(?:extend|extension|\bmove|push|postpone|adjust|shift|additional time|more time)/i, /not (?:be )?(?:responsible|liable|in breach)[^.]{0,80}(?:delay|late)/i] }
        ],
        why: [/late|delay|slip/i, /depend|need|material|feedback|input/i, /date|deadline|timeline|schedule/i],
        model: "The Client shall give the Consultant the material, access and feedback listed in Schedule 1 on time. If the Client is late, the Consultant's dates are extended by the same number of days.",
        modelComment: "The project dates depend on the Client's material and feedback. We have added that if these are late, the Consultant's dates move by the same number of days." }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports[ex.id] = ex; else (root.VBExercises = root.VBExercises || {})[ex.id] = ex;
})(this);
