-- TraceHub public blog content seed for Cloudflare D1.

-- Idempotent: preserves existing rows and only inserts missing slug+locale variants.

-- Includes published articles only; drafts remain unpublished and are not exposed.

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'f852f90d-8ae7-5442-89e2-54a7e8f28917', 'Welcome to TraceHub Inventory', 'welcome-to-tracehub-inventory', 'en', 'Why we built an asset management platform around a simple idea: you shouldn’t need expensive hardware or a spreadsheet marathon to know what you own.', '
      <p>Every company that owns physical equipment eventually runs into the same problem: nobody
      can say, with confidence, exactly what they own, where it is, or what it''s worth. Not out of
      negligence — out of accumulation. A spreadsheet started three years ago with forty rows
      quietly grows to four thousand, half of them unverified, some of them describing equipment
      that was sold, lost, or scrapped a year ago without anyone updating the sheet.</p>

      <p>TraceHub Inventory exists because we think that problem is solvable without buying
      hardware, without hiring a full-time asset administrator, and without treating depreciation
      like a once-a-year accounting chore. This post is an introduction to how we think about the
      problem, and a plain-language walkthrough of how the platform actually works.</p>

      <h3>The three failure points of traditional asset tracking</h3>
      <p>Almost every organization we''ve spoken with about equipment tracking runs into the same
      three walls, usually in this order:</p>
      <p><strong>Visibility decays over time.</strong> A spreadsheet or a paper register is accurate
      the day it''s created and less accurate every day after. There''s no mechanism forcing an
      update when an asset moves, gets reassigned, or breaks down — so the record and reality
      drift apart until someone notices during an audit, usually the hard way.</p>
      <p><strong>Depreciation becomes a guess.</strong> Without a system doing the arithmetic
      automatically, book values either get ignored entirely or estimated once a year in a rushed
      spreadsheet formula that nobody fully trusts. Decisions about repair-versus-replace end up
      based on gut feeling rather than an actual number.</p>
      <p><strong>Tracking hardware is expensive to justify.</strong> RFID readers and GPS trackers
      solve real problems, but the upfront cost and installation effort put them out of reach for
      most small and mid-sized operations — which is precisely the segment that struggles most
      with visibility in the first place.</p>

      <h3>How TraceHub approaches each one</h3>
      <p>We didn''t set out to build a smarter spreadsheet. We built the platform around three
      specific mechanisms, each aimed directly at one of those failure points.</p>

      <img src="/blog/asset-lifecycle.svg" alt="Asset lifecycle: Register, Track, Depreciate, Dispose" style="width:100%;border-radius:16px;margin:1.5rem 0;" />

      <p><strong>Real-time location, from a phone camera.</strong> Every asset gets a unique QR
      code the moment it''s registered. Define your checkpoints — a warehouse, a branch office, a
      job site — and any team member can scan an asset in or out using the camera they already
      carry. No reader hardware, no installation, no per-unit tracking fee. The location history
      updates the instant a scan happens, not whenever someone remembers to update a sheet.</p>

      <p><strong>Depreciation calculated automatically, not estimated once a year.</strong> Every
      asset category carries a useful-life and scrap-value profile. The moment you enter a purchase
      price while registering an asset, TraceHub calculates straight-line depreciation on the spot:
      current book value, annual depreciation, and a suggested disposal date. As a concrete example:
      a $500 laptop with a 5-year useful life and a 10% scrap value depreciates by $90 a year —
      three years in, its book value sits at $230, calculated the instant you view the asset rather
      than reconstructed at year-end.</p>

      <p><strong>Structure that scales with the organization, not against it.</strong> Super Admin,
      Company Admin, Manager, and Staff each see exactly what their role needs. Assignments track
      who currently has an asset — whether that''s an employee or an outside contact — with
      automatic reminders three days before something is due back, and again on the day itself.
      Every scan, edit, and assignment lands in one audit trail, so "who had this last" stops being
      a mystery.</p>

      <h3>Who this is actually for</h3>
      <p>We built TraceHub with a specific kind of organization in mind: one with real physical
      assets — laptops, vehicles, generators, tools, networking equipment — spread across more
      than one location, managed by more than one person, where the informal system (a shared
      spreadsheet, a WhatsApp group, institutional memory) has started to strain. Logistics
      companies, field service operators, IT departments, consultancies with equipment fleets, and
      multi-branch retail operations tend to feel this most acutely.</p>

      <p>If you''re currently tracking equipment on a single spreadsheet that only one person really
      understands, that''s usually the moment this becomes worth solving properly — before an
      asset walks off, not after.</p>

      <h3>What''s ahead</h3>
      <p>This platform is under active development. Reporting, integrations, and automation are
      areas we''re continuing to build out, and we''ll be writing about each meaningful addition here
      as it ships — not as a marketing exercise, but as an honest account of what''s actually new
      and why we built it that way.</p>

      <p>If you''re dealing with any of the problems above, the first ten assets are free for
      thirty days, with no card required to start. We''d genuinely like to know what you think.</p>
    ', '/blog/welcome-cover.svg', 'TraceHub Team', '2026-08-01T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'welcome-to-tracehub-inventory' AND locale = 'en');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'fc446e53-ff8f-54a9-9ebd-be914e04feb0', 'Repair or Replace? A Practical Framework for the Decision Every Asset Manager Eventually Faces', 'repair-or-replace-decision-framework', 'en', 'Most "repair or replace" calls are made on gut feel and whoever shouts loudest in the meeting. Here’s a framework that replaces the guesswork with numbers you can actually defend.', '
      <p>Somewhere in every organization with physical equipment, there''s a generator, a forklift, or
      a fleet vehicle sitting in a repair queue right now while someone decides whether it''s worth
      fixing again. The decision usually gets made one of three ways: whoever''s loudest in the
      meeting wins, the maintenance team fixes it because that''s their job and nobody told them not
      to, or it gets punted another quarter because nobody wants to own the capital expense. None of
      those are actually a decision — they''re a default.</p>

      <p>This is a genuinely hard problem to reason about by gut feel, because the real answer
      depends on combining numbers that live in different departments and rarely end up in the same
      spreadsheet: what the asset is actually worth today, how much it''s cost you in repairs so far,
      how likely it is to fail again soon, and what a replacement would cost. This post walks through
      a framework for combining those numbers properly — the same one we ended up building directly
      into TraceHub''s Disposal Intelligence Engine, because we kept doing this calculation by hand
      for our own equipment and got tired of rebuilding the spreadsheet every time.</p>

      <h3>Why "it still runs" is the wrong question</h3>
      <p>The instinct with aging equipment is to ask "does it still work?" and keep repairing as long
      as the answer is yes. That''s the wrong question, for a simple reason: almost anything can be
      kept running with enough money and enough downtime. The right question is whether continuing
      to repair it is a good use of money compared to the alternative — and that requires comparing
      real numbers, not vibes.</p>

      <p>There are five inputs that actually matter, and gut-feel decisions typically only weigh one
      or two of them:</p>

      <p><strong>1. Age relative to expected useful life.</strong> A five-year-old forklift with a
      seven-year expected life is in a very different position than the same forklift at year nine.
      This sounds obvious, but it''s frequently ignored in practice — maintenance teams often don''t
      have easy access to what "expected life" even is for a given asset category, so the number
      never enters the conversation.</p>

      <p><strong>2. Cumulative maintenance and repair spend, measured against replacement cost — not
      against the original purchase price.</strong> This is the single most common mistake we see.
      An asset bought for $8,000 five years ago might cost $12,000 to replace today after inflation
      and currency movement. If you''ve already spent $6,000 keeping the old one running, comparing
      that $6,000 to the original $8,000 price tag makes it look almost break-even. Comparing it to
      the real $12,000 replacement cost tells a very different story: you''re halfway to a brand-new
      unit''s price, on a machine that''s already old.</p>

      <p><strong>3. Repair frequency, not just repair cost.</strong> A machine that''s needed three
      repairs in the last six months is telling you something a total-dollars figure doesn''t
      capture: it''s entering a failure pattern, not absorbing one-off bad luck. Frequency is a
      leading indicator; cumulative cost is a lagging one. By the time the lagging indicator looks
      bad, you''ve usually already had the leading one flashing for a while.</p>

      <p><strong>4. Current health and condition</strong> — not just age and repair history, but
      an actual assessment of the equipment''s present state: inspection scores, technician
      ratings, operating environment (a generator running in a dusty, high-corrosion coastal site
      wears faster than an identical unit in a climate-controlled warehouse, regardless of age).</p>

      <p><strong>5. How critical the asset is to operations.</strong> A backup generator that''s rarely
      used tolerates a slower repair-vs-replace decision than the single delivery vehicle a small
      logistics operation depends on daily. Criticality doesn''t change the math on cost, but it
      changes how much repair-cycle risk you can tolerate while the decision gets made.</p>

      <h3>A worked example</h3>
      <p>Take a mid-sized pickup truck used for field deliveries, purchased four years ago for
      $28,000, with a typical useful life of 8 years for that vehicle class. Over the past year it''s
      needed three unscheduled repairs totalling $4,200. Today''s replacement cost for an equivalent
      new vehicle is $34,000 (prices for that class have risen since the original purchase). Its
      current book value, after four years of depreciation, sits around $14,000.</p>

      <p>Run the five factors: it''s at 50% of its expected life (not yet a strong signal on its own),
      but $4,200 in repairs in a single year against a $34,000 replacement cost is 12% of replacement
      value spent in twelve months — a meaningful number on its own, and a concerning trend if it
      repeats. Three repairs in six months is a frequency pattern, not a one-off. If a recent
      inspection also flagged declining condition, that''s four of the five factors pointing the same
      direction. The conclusion isn''t "it still runs, so keep going" — it''s "the pattern says this
      is the year to plan the replacement, not wait for a roadside failure to force the decision."</p>

      <p>Notice what made this possible: not a single dramatic red flag, but several moderate signals
      converging. That''s exactly the kind of pattern gut-feel decisions miss, because no one number
      looks alarming enough to raise on its own.</p>

      <h3>Turning this into a repeatable score, not a one-off analysis</h3>
      <img src="/blog/disposal-score-breakdown.svg" alt="Pie chart breakdown of the Disposal Readiness Score: Age 25%, Maintenance cost 20%, Depreciation 15%, Repair frequency 15%, Health 10%, Market value 10%, Criticality 5%" style="width:100%;border-radius:16px;margin:1.5rem 0;background:#fff;" />
      <p>The framework above works fine as a one-time exercise for a single asset. It breaks down at
      scale — nobody re-runs a five-factor manual analysis every time an asset needs a repair
      across a fleet of 200 vehicles and machines. That''s the actual reason we built TraceHub''s
      Disposal Intelligence Engine as a standing score rather than a report you generate on demand:
      every asset gets a live Disposal Readiness Score (0–100), recalculated automatically as new
      maintenance records, repairs, and inspections come in, weighted across age (25%), depreciation
      (15%), maintenance cost relative to replacement value (20%), repair frequency (15%), health
      score (10%), current market value (10%), and business criticality (5%).</p>

      <p>The weights aren''t arbitrary — they reflect that maintenance cost relative to replacement
      value and age are the two heaviest signals in practice, with repair frequency close behind,
      which matches what the worked example above actually showed. When the score crosses a
      threshold, the system doesn''t just flag the asset — it recommends a specific action (repair,
      sell, or scrap) and a realistic timeframe, and the executive summary is written in plain
      language rather than a raw score: "Repair cost exceeds expected operational benefit; replace
      within 3 months" is a sentence a non-technical manager can act on immediately.</p>

      <h3>The part most frameworks skip: did the recommendation actually hold up?</h3>
      <p>Every scoring model eventually gets ignored sometimes — a manager decides to keep repairing
      an asset the system flagged, for reasons that might be perfectly good (cash flow timing, a
      planned fleet refresh next quarter, a vehicle that''s genuinely still reliable despite the
      numbers). That''s a legitimate business decision, not a system failure. But it''s worth actually
      tracking what happens next: did the asset go on to fail shortly after the recommendation was
      ignored, or did it keep running fine for another year?</p>

      <p>We built this feedback loop directly into TraceHub rather than leaving it as an unanswered
      question: every time a disposal recommendation is rejected, the system quietly notes the
      asset''s incident count at that moment, and checks back later to see whether a real failure
      followed. Over time, that builds an honest, company-specific answer to "how reliable are these
      recommendations for us, specifically" — not a marketing claim about AI accuracy, but a real,
      auditable number derived from what actually happened after past decisions, which then feeds
      back into how much weight future recommendations get.</p>

      <h3>The takeaway</h3>
      <p>You don''t need a sophisticated system to make better repair-vs-replace decisions — you need
      to consistently look at replacement cost (not original price), repair frequency (not just
      total spend), and current condition together, instead of defaulting to "it still runs." The
      system just makes that consistent and automatic instead of something someone has to remember
      to do properly every time, for every asset, across an entire fleet.</p>
    ', '/blog/repair-replace-cover.svg', 'TraceHub Team', '2026-08-02T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'repair-or-replace-decision-framework' AND locale = 'en');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'add0c8b4-06c2-556b-9877-b9996732e25e', 'Depreciation Doesn’t Have to Be a Mystery: What Your Equipment Is Actually Worth Today', 'understanding-asset-depreciation', 'en', 'A plain-language guide to what depreciation really measures, a full worked example, and the four mistakes that quietly distort the number at most companies.', '
      <p>Ask a facilities manager what their five-year-old generator is worth, and you''ll usually
      get one of two answers. Either a confident number that turns out to be the original purchase
      price with no adjustment at all, or an honest shrug. Neither is really their fault —
      depreciation has a reputation as an accounting formality, something that lives in a
      spreadsheet nobody opens until the auditor asks for it. That reputation is wrong, and it''s
      costing companies real money.</p>

      <p>This is a plain-language walkthrough of what depreciation actually is, why it deserves more
      attention than it usually gets, and how to think about it in a way that holds up when someone
      asks you to defend the number.</p>

      <h3>Why this isn''t just an accounting exercise</h3>
      <p>Depreciation gets filed under "finance''s problem," which undersells what it''s actually
      useful for. A current, accurate book value feeds directly into decisions that have nothing to
      do with tax season:</p>
      <ul>
        <li><strong>Budgeting.</strong> If you don''t know what your fleet is genuinely worth today,
        you can''t forecast next year''s replacement spend — you''re guessing, and guesses tend to
        be optimistic.</li>
        <li><strong>Insurance.</strong> Claims and coverage levels are argued over actual cash
        value, not sentimental value or the number on a five-year-old invoice.</li>
        <li><strong>The repair-or-replace call.</strong> You genuinely cannot make that decision well
        without knowing current value — it''s the other half of the comparison, alongside repair
        cost. We wrote a full framework for that decision
        <a href="/blog/repair-or-replace-decision-framework">here</a> if you haven''t seen it.</li>
        <li><strong>Selling or trading in equipment.</strong> A defensible book value is your opening
        position in that negotiation, not an afterthought once a buyer asks.</li>
      </ul>
      <p>Treat depreciation as a live number that changes what you''d do today, and it stops being
      paperwork.</p>

      <h3>The idea in one sentence</h3>
      <p>Depreciation is not "how old is this thing." It''s an estimate of how much of an asset''s
      economic value has already been used up, based on the assumption that value declines
      predictably from a purchase price down to a residual (scrap) value over its useful life.</p>

      <p>The simplest version of that estimate — <strong>straight-line depreciation</strong> —
      spreads that decline evenly across every year. Take a $12,000 generator with an 8-year useful
      life and a residual value of 10% ($1,200 once it''s fully depreciated):</p>

      <div class="not-prose" style="background:#F4F7FA;border-radius:14px;padding:1.25rem 1.5rem;margin:1.5rem 0;font-family:ui-monospace,monospace;font-size:0.92rem;">
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #E2E8F0;"><span style="color:#64748B;">Depreciable base</span><span>$12,000 − $1,200 = $10,800</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #E2E8F0;"><span style="color:#64748B;">Annual depreciation</span><span>$10,800 ÷ 8 years = <strong>$1,350 / year</strong></span></div>
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;"><span style="color:#64748B;">Book value after 3 years</span><span style="color:#1A4D8F;font-weight:700;">$12,000 − ($1,350 × 3) = $7,950</span></div>
      </div>

      <p>That''s it — the entire calculation. No spreadsheet macro required. If you want to try it
      on your own numbers right now rather than take our word for the arithmetic, the
      <a href="/docs/smart-depreciation-engine">Smart Depreciation Engine documentation</a> has a
      live calculator built directly into the page using this exact formula.</p>

      <h3>Where straight-line quietly stops being honest</h3>
      <p>Straight-line''s assumption — identical wear every single year — is a reasonable
      starting point and a genuinely poor description of how most equipment actually ages. Two
      generators bought on the same day, same model, same price, can be worth very different
      amounts three years later depending on what actually happened to them:</p>

      <img src="/blog/depreciation-curves-diagram.svg" alt="Chart comparing straight-line depreciation against light-duty and heavy-duty actual usage curves" style="width:100%;border-radius:16px;margin:1.5rem 0;" />

      <p>A unit run lightly, serviced on schedule, kept somewhere dry and climate-controlled holds
      more value than the straight-line estimate predicts. A unit run hard, exposed to salt air or
      dust, with maintenance that slipped a few times — loses value faster than a straight line
      admits. Both are described identically by a spreadsheet that only knows "purchase price" and
      "years owned."</p>

      <p>This is exactly the gap TraceHub''s <a href="/docs/ai-adaptive-depreciation-in-depth">AI
      Adaptive depreciation method</a> is built to close — it adjusts the depreciation rate using
      real usage intensity, maintenance history, environmental conditions, and (when you have it)
      current market value, rather than assuming every asset in a category ages identically. If
      you''re curious about the full menu of options, including the time-based methods (straight-line,
      declining balance, double-declining, sum-of-years) and usage-based methods (units of
      production, machine hours, mileage), we''ve documented the math behind
      <a href="/docs/time-based-depreciation-methods">each time-based method</a> and
      <a href="/docs/usage-based-depreciation-methods">each usage-based method</a> in detail. There''s
      also a genuinely useful option if none of the built-in methods fit your situation: you can
      <a href="/docs/writing-custom-depreciation-formulas">write your own depreciation formula</a>
      using your organization''s own variables.</p>

      <h3>Four mistakes we see constantly</h3>
      <p>None of these are exotic — they''re just easy to drift into once depreciation becomes a
      once-a-year chore instead of a live number.</p>
      <p><strong>1. Using the original purchase price forever.</strong> If an asset''s real market
      value has moved meaningfully — up or down — and nobody updates the input, every
      downstream calculation quietly inherits a stale assumption.</p>
      <p><strong>2. Ignoring residual value entirely.</strong> Assuming an asset depreciates to zero
      overstates the loss and can distort a repair-versus-replace comparison in the wrong
      direction — most equipment is still worth something even fully depreciated on paper.</p>
      <p><strong>3. Treating "depreciated" and "worthless" as the same thing.</strong> A fully
      depreciated asset on the books can still be doing real, valuable work. Book value and
      operational value are related, not identical.</p>
      <p><strong>4. Only thinking about it once a year.</strong> By the time an annual review
      surfaces a problem asset, you''ve usually already absorbed months of a bad decision — a
      repair that shouldn''t have been approved, a replacement that got delayed too long. A number
      that updates the moment new data arrives catches this while there''s still time to act on it.</p>

      <h3>The bigger picture: depreciation feeds everything else</h3>
      <p>Book value isn''t just a number that sits quietly in a report. In TraceHub, it''s one of the
      seven inputs behind the <a href="/docs/disposal-intelligence-engine">Disposal Intelligence
      Engine''s</a> Keep/Repair/Sell/Scrap/Replace recommendation, and it rolls up into your fleet''s
      overall <a href="/docs/fleet-intelligence-formulas-explained">Capital at Risk</a> figure on the
      dashboard — the real dollar exposure sitting in equipment that''s already in poor
      condition. Get the underlying number right, and everything built on top of it gets more
      trustworthy along with it.</p>

      <p>If you''re currently estimating this once a year in a spreadsheet, or not at all, the first
      ten assets are free to register and track for thirty days — no card required. Depreciation
      calculates itself the moment you enter a purchase price.</p>
    ', '/blog/depreciation-explained-cover.svg', 'TraceHub Team', '2026-08-04T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'understanding-asset-depreciation' AND locale = 'en');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT '42b68670-1683-5d74-85ac-5c419467fb29', 'Bienvenue sur TraceHub Inventory', 'welcome-to-tracehub-inventory', 'fr', 'Pourquoi nous avons conçu une plateforme de gestion d''actifs autour d''une idée simple : vous ne devriez pas avoir besoin de matériel coûteux ni d''un marathon de tableurs pour savoir ce que vous possédez.', '
      <p>Toute entreprise possédant des équipements physiques finit par rencontrer le même problème :
      personne ne peut affirmer avec certitude ce qu''elle possède exactement, où cela se trouve, ni ce
      que cela vaut. Pas par négligence — par accumulation. Un tableur commencé il y a trois ans avec
      quarante lignes atteint discrètement quatre mille lignes, dont la moitié n''est pas vérifiée,
      certaines décrivant du matériel vendu, perdu ou mis au rebut il y a un an sans que personne n''ait
      mis à jour la feuille.</p>

      <p>TraceHub Inventory existe parce que nous pensons que ce problème est résoluble sans acheter
      de matériel, sans embaucher un administrateur d''actifs à temps plein, et sans traiter la
      dépréciation comme une corvée comptable annuelle. Cet article est une introduction à notre façon
      d''aborder le problème, et une explication en langage clair du fonctionnement réel de la
      plateforme.</p>

      <h3>Les trois points de rupture du suivi d''actifs traditionnel</h3>
      <p>Presque toutes les organisations avec qui nous avons discuté du suivi d''équipement se heurtent
      aux trois mêmes murs, généralement dans cet ordre :</p>
      <p><strong>La visibilité se dégrade avec le temps.</strong> Un tableur ou un registre papier est
      exact le jour de sa création et de moins en moins précis chaque jour suivant. Rien ne force une
      mise à jour lorsqu''un actif est déplacé, réaffecté ou tombe en panne — le registre et la réalité
      s''éloignent donc jusqu''à ce que quelqu''un le remarque lors d''un audit, généralement de la manière
      la plus difficile.</p>
      <p><strong>La dépréciation devient une estimation.</strong> Sans un système effectuant
      automatiquement le calcul, les valeurs comptables sont soit complètement ignorées, soit estimées
      une fois par an dans une formule de tableur bâclée à laquelle personne ne fait vraiment confiance.
      Les décisions de réparation ou de remplacement finissent par reposer sur l''instinct plutôt que sur
      un chiffre réel.</p>
      <p><strong>Le matériel de suivi coûte cher à justifier.</strong> Les lecteurs RFID et les
      traceurs GPS résolvent de vrais problèmes, mais le coût initial et l''effort d''installation les
      rendent inaccessibles à la plupart des petites et moyennes structures — précisément le
      segment qui souffre le plus du manque de visibilité au départ.</p>

      <h3>Comment TraceHub aborde chacun de ces points</h3>
      <p>Nous ne cherchions pas à créer un tableur plus intelligent. Nous avons conçu la plateforme
      autour de trois mécanismes précis, chacun visant directement l''un de ces points de rupture.</p>

      <img src="/blog/asset-lifecycle.svg" alt="Cycle de vie d''un actif : Enregistrer, Suivre, Déprécier, Mettre au rebut" style="width:100%;border-radius:16px;margin:1.5rem 0;" />

      <p><strong>Localisation en temps réel, depuis la caméra d''un téléphone.</strong> Chaque actif
      reçoit un code QR unique dès son enregistrement. Définissez vos points de contrôle — un
      entrepôt, une agence, un chantier — et n''importe quel membre de l''équipe peut scanner un actif
      à l''entrée ou à la sortie avec la caméra qu''il possède déjà. Aucun lecteur matériel, aucune
      installation, aucun frais de suivi par unité. L''historique de localisation se met à jour à
      l''instant du scan, pas lorsque quelqu''un se souvient de mettre à jour une feuille.</p>

      <p><strong>Dépréciation calculée automatiquement, pas estimée une fois par an.</strong> Chaque
      catégorie d''actif porte un profil de durée de vie utile et de valeur résiduelle. Dès que vous
      saisissez un prix d''achat en enregistrant un actif, TraceHub calcule immédiatement la
      dépréciation linéaire : valeur comptable actuelle, dépréciation annuelle et date de mise au rebut
      suggérée. Exemple concret : un ordinateur portable de 500 $ avec une durée de vie utile de 5 ans
      et une valeur résiduelle de 10 % se déprécie de 90 $ par an — trois ans plus tard, sa valeur
      comptable se situe à 230 $, calculée à l''instant où vous consultez l''actif plutôt que reconstituée
      en fin d''année.</p>

      <p><strong>Une structure qui évolue avec l''organisation, pas contre elle.</strong> Super Admin,
      Administrateur d''entreprise, Responsable et Personnel voient chacun exactement ce dont leur rôle
      a besoin. Les affectations suivent qui détient actuellement un actif — qu''il s''agisse d''un
      employé ou d''un contact externe — avec des rappels automatiques trois jours avant l''échéance,
      puis le jour même. Chaque scan, modification et affectation atterrit dans un seul journal
      d''audit, si bien que « qui avait ceci en dernier » cesse d''être un mystère.</p>

      <h3>À qui cela s''adresse réellement</h3>
      <p>Nous avons conçu TraceHub en pensant à un type d''organisation précis : celle qui possède de
      vrais actifs physiques — ordinateurs portables, véhicules, générateurs, outils, équipements
      réseau — répartis sur plus d''un site, gérés par plus d''une personne, où le système informel
      (un tableur partagé, un groupe WhatsApp, la mémoire institutionnelle) commence à montrer ses
      limites. Les entreprises de logistique, les prestataires de services sur le terrain, les
      services informatiques, les cabinets de conseil possédant des parcs d''équipement, et les
      enseignes de vente au détail multi-sites ressentent généralement cela le plus fortement.</p>

      <p>Si vous suivez actuellement votre équipement sur un unique tableur que seule une personne
      comprend vraiment, c''est généralement le moment où cela devient nécessaire à résoudre
      sérieusement — avant qu''un actif ne disparaisse, pas après.</p>

      <h3>Ce qui s''en vient</h3>
      <p>Cette plateforme est en développement actif. Les rapports, les intégrations et
      l''automatisation sont des domaines que nous continuons à développer, et nous écrirons ici à
      propos de chaque ajout significatif au fur et à mesure de son déploiement — non pas comme un
      exercice marketing, mais comme un compte rendu honnête de ce qui est réellement nouveau et
      pourquoi nous l''avons conçu ainsi.</p>

      <p>Si vous êtes confronté à l''un des problèmes ci-dessus, les dix premiers actifs sont gratuits
      pendant trente jours, sans carte requise pour commencer. Nous aimerions sincèrement connaître
      votre avis.</p>
    ', '/blog/welcome-cover.svg', 'Équipe TraceHub', '2026-08-01T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'welcome-to-tracehub-inventory' AND locale = 'fr');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'dc5e70f1-2086-59c7-961e-34d7d61a458d', 'Réparer ou remplacer ? Un cadre pratique pour la décision à laquelle tout gestionnaire d’actifs finit par être confronté', 'repair-or-replace-decision-framework', 'fr', 'La plupart des décisions de « réparer ou remplacer » se prennent à l''instinct, au profit de celui qui parle le plus fort en réunion. Voici un cadre qui remplace l''intuition par des chiffres que vous pouvez réellement défendre.', '
      <p>Dans chaque organisation possédant des équipements physiques, il y a en ce moment même un
      générateur, un chariot élévateur ou un véhicule de flotte qui attend dans une file de réparation
      pendant que quelqu''un décide si cela vaut encore la peine d''être réparé. La décision se prend
      généralement de l''une de ces trois façons : celui qui parle le plus fort en réunion l''emporte,
      l''équipe de maintenance répare parce que c''est son travail et que personne ne lui a dit le
      contraire, ou la décision est reportée d''un trimestre parce que personne ne veut assumer la
      dépense en capital. Aucune de ces options n''est réellement une décision — c''est un choix par
      défaut.</p>

      <p>C''est un problème authentiquement difficile à raisonner à l''instinct, car la véritable réponse
      dépend de la combinaison de chiffres qui vivent dans différents services et se retrouvent
      rarement dans le même tableur : ce que l''actif vaut réellement aujourd''hui, combien il vous a
      coûté en réparations jusqu''à présent, la probabilité qu''il tombe à nouveau en panne bientôt, et
      ce que coûterait un remplacement. Cet article présente un cadre pour combiner correctement ces
      chiffres — le même que nous avons fini par intégrer directement dans le moteur d''intelligence
      de mise au rebut de TraceHub, parce que nous refaisions ce calcul à la main pour notre propre
      équipement et en avions assez de reconstruire le tableur à chaque fois.</p>

      <h3>Pourquoi « ça marche encore » est la mauvaise question</h3>
      <p>Le réflexe face à un équipement vieillissant est de demander « est-ce que ça fonctionne
      encore ? » et de continuer à réparer tant que la réponse est oui. C''est la mauvaise question,
      pour une raison simple : presque tout peut être maintenu en fonctionnement avec assez d''argent
      et assez de temps d''immobilisation. La bonne question est de savoir si continuer à réparer est
      un bon usage de l''argent par rapport à l''alternative — et cela nécessite de comparer de vrais
      chiffres, pas des impressions.</p>

      <p>Cinq éléments comptent réellement, et les décisions à l''instinct n''en pèsent généralement
      qu''un ou deux :</p>

      <p><strong>1. L''âge par rapport à la durée de vie utile attendue.</strong> Un chariot élévateur
      de cinq ans avec une durée de vie attendue de sept ans est dans une position très différente du
      même chariot à sa neuvième année. Cela semble évident, mais c''est fréquemment ignoré en
      pratique — les équipes de maintenance n''ont souvent pas facilement accès à ce qu''est la « durée
      de vie attendue » pour une catégorie d''actif donnée, si bien que ce chiffre n''entre jamais dans
      la conversation.</p>

      <p><strong>2. Les dépenses cumulées de maintenance et de réparation, mesurées par rapport au coût
      de remplacement — pas au prix d''achat initial.</strong> C''est l''erreur la plus courante que
      nous constatons. Un actif acheté 8 000 $ il y a cinq ans pourrait coûter 12 000 $ à remplacer
      aujourd''hui après inflation et fluctuation monétaire. Si vous avez déjà dépensé 6 000 $ pour
      maintenir l''ancien en fonctionnement, comparer ces 6 000 $ au prix d''origine de 8 000 $ donne
      l''impression d''un quasi-équilibre. Le comparer au véritable coût de remplacement de 12 000 $
      raconte une tout autre histoire : vous êtes à mi-chemin du prix d''une unité neuve, sur une
      machine déjà vieille.</p>

      <p><strong>3. La fréquence des réparations, pas seulement leur coût.</strong> Une machine qui a
      eu besoin de trois réparations au cours des six derniers mois vous dit quelque chose qu''un
      chiffre total en dollars ne capture pas : elle entre dans un schéma de panne, elle n''absorbe pas
      simplement de la malchance ponctuelle. La fréquence est un indicateur avancé ; le coût cumulé est
      un indicateur retardé. Au moment où l''indicateur retardé paraît mauvais, l''indicateur avancé
      clignotait généralement déjà depuis un moment.</p>

      <p><strong>4. L''état de santé actuel</strong> — pas seulement l''âge et l''historique des
      réparations, mais une véritable évaluation de l''état présent de l''équipement : scores
      d''inspection, évaluations des techniciens, environnement d''exploitation (un générateur
      fonctionnant sur un site côtier poussiéreux à forte corrosion s''use plus vite qu''une unité
      identique dans un entrepôt climatisé, indépendamment de l''âge).</p>

      <p><strong>5. L''importance de l''actif pour les opérations.</strong> Un générateur de secours
      rarement utilisé tolère une décision de réparation ou de remplacement plus lente que l''unique
      véhicule de livraison dont dépend quotidiennement une petite entreprise de logistique. La
      criticité ne change pas le calcul du coût, mais elle change le niveau de risque de cycle de
      réparation que vous pouvez tolérer pendant que la décision se prend.</p>

      <h3>Un exemple concret</h3>
      <p>Prenons une camionnette de taille moyenne utilisée pour les livraisons sur le terrain, achetée
      il y a quatre ans pour 28 000 $, avec une durée de vie utile typique de 8 ans pour cette
      catégorie de véhicule. Au cours de la dernière année, elle a nécessité trois réparations
      imprévues totalisant 4 200 $. Le coût de remplacement actuel pour un véhicule neuf équivalent est
      de 34 000 $ (les prix de cette catégorie ont augmenté depuis l''achat initial). Sa valeur
      comptable actuelle, après quatre ans de dépréciation, se situe autour de 14 000 $.</p>

      <p>Passons en revue les cinq facteurs : elle en est à 50 % de sa durée de vie attendue (pas
      encore un signal fort en soi), mais 4 200 $ de réparations en une seule année contre un coût de
      remplacement de 34 000 $ représente 12 % de la valeur de remplacement dépensée en douze mois —
      un chiffre significatif en soi, et une tendance préoccupante si elle se répète. Trois réparations
      en six mois constituent un schéma de fréquence, pas un incident isolé. Si une inspection récente
      a également signalé un état en déclin, cela fait quatre des cinq facteurs pointant dans la même
      direction. La conclusion n''est pas « ça marche encore, donc on continue » — c''est « le schéma
      indique que c''est l''année pour planifier le remplacement, pas pour attendre qu''une panne sur la
      route force la décision ».</p>

      <p>Remarquez ce qui a rendu cela possible : non pas un unique signal d''alarme spectaculaire, mais
      plusieurs signaux modérés qui convergent. C''est exactement le genre de schéma que les décisions à
      l''instinct manquent, car aucun chiffre pris isolément ne semble assez alarmant pour être
      soulevé.</p>

      <h3>Transformer cela en un score reproductible, pas en une analyse ponctuelle</h3>
      <img src="/blog/disposal-score-breakdown.svg" alt="Graphique circulaire de la répartition du score de préparation à la mise au rebut : Âge 25%, Coût de maintenance 20%, Dépréciation 15%, Fréquence de réparation 15%, Santé 10%, Valeur marchande 10%, Criticité 5%" style="width:100%;border-radius:16px;margin:1.5rem 0;background:#fff;" />
      <p>Le cadre ci-dessus fonctionne bien comme exercice ponctuel pour un seul actif. Il s''effondre à
      grande échelle — personne ne relance une analyse manuelle à cinq facteurs chaque fois qu''un
      actif nécessite une réparation, sur un parc de 200 véhicules et machines. C''est la véritable
      raison pour laquelle nous avons conçu le moteur d''intelligence de mise au rebut de TraceHub
      comme un score permanent plutôt qu''un rapport que vous générez à la demande : chaque actif reçoit
      un score de préparation à la mise au rebut en direct (0 à 100), recalculé automatiquement à
      mesure que de nouveaux enregistrements de maintenance, de réparations et d''inspections arrivent,
      pondéré selon l''âge (25 %), la dépréciation (15 %), le coût de maintenance par rapport à la
      valeur de remplacement (20 %), la fréquence des réparations (15 %), le score de santé (10 %), la
      valeur marchande actuelle (10 %) et la criticité opérationnelle (5 %).</p>

      <p>Les pondérations ne sont pas arbitraires — elles reflètent le fait que le coût de
      maintenance par rapport à la valeur de remplacement et l''âge sont les deux signaux les plus
      lourds en pratique, avec la fréquence des réparations juste derrière, ce qui correspond à ce que
      l''exemple concret ci-dessus a effectivement montré. Lorsque le score franchit un seuil, le
      système ne se contente pas de signaler l''actif — il recommande une action précise (réparer,
      vendre ou mettre au rebut) et un délai réaliste, et le résumé exécutif est rédigé en langage
      clair plutôt qu''en score brut : « Le coût de réparation dépasse le bénéfice opérationnel
      attendu ; remplacer dans les 3 mois » est une phrase qu''un gestionnaire non technique peut
      exploiter immédiatement.</p>

      <h3>Ce que la plupart des cadres omettent : la recommandation s''est-elle vraiment vérifiée ?</h3>
      <p>Tout modèle de notation finit par être ignoré parfois — un gestionnaire décide de continuer
      à réparer un actif signalé par le système, pour des raisons qui peuvent être parfaitement
      valables (calendrier de trésorerie, renouvellement de flotte prévu le trimestre prochain, un
      véhicule véritablement encore fiable malgré les chiffres). C''est une décision commerciale
      légitime, pas un échec du système. Mais il vaut la peine de suivre réellement ce qui se passe
      ensuite : l''actif est-il tombé en panne peu après que la recommandation a été ignorée, ou a-t-il
      continué à bien fonctionner pendant une année de plus ?</p>

      <p>Nous avons intégré cette boucle de rétroaction directement dans TraceHub plutôt que de la
      laisser sans réponse : chaque fois qu''une recommandation de mise au rebut est rejetée, le système
      note discrètement le nombre d''incidents de l''actif à ce moment-là, et vérifie plus tard si une
      véritable panne a suivi. Avec le temps, cela construit une réponse honnête et propre à
      l''entreprise à la question « à quel point ces recommandations sont-elles fiables pour nous,
      spécifiquement » — pas une affirmation marketing sur la précision de l''IA, mais un chiffre réel
      et vérifiable dérivé de ce qui s''est réellement passé après les décisions passées, qui alimente
      ensuite le poids accordé aux futures recommandations.</p>

      <h3>À retenir</h3>
      <p>Vous n''avez pas besoin d''un système sophistiqué pour prendre de meilleures décisions de
      réparation ou de remplacement — vous devez systématiquement examiner ensemble le coût de
      remplacement (pas le prix d''origine), la fréquence des réparations (pas seulement la dépense
      totale) et l''état actuel, au lieu de vous contenter de « ça marche encore ». Le système ne fait
      que rendre cela cohérent et automatique, plutôt que quelque chose que quelqu''un doit se souvenir
      de faire correctement à chaque fois, pour chaque actif, à travers tout un parc.</p>
    ', '/blog/repair-replace-cover.svg', 'Équipe TraceHub', '2026-08-02T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'repair-or-replace-decision-framework' AND locale = 'fr');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'f145b1b6-391a-5c4b-b4bc-843e8e2cb2ce', 'La dépréciation n’a pas à être un mystère : ce que votre équipement vaut réellement aujourd’hui', 'understanding-asset-depreciation', 'fr', 'Un guide en langage clair sur ce que mesure réellement la dépréciation, un exemple complet chiffré, et les quatre erreurs qui faussent discrètement ce chiffre dans la plupart des entreprises.', '
      <p>Demandez à un responsable des installations combien vaut son générateur vieux de cinq
      ans, et vous obtiendrez généralement l''une de deux réponses. Soit un chiffre confiant qui
      s''avère être le prix d''achat d''origine sans aucun ajustement, soit un haussement d''épaules
      honnête. Aucune des deux n''est vraiment de leur faute — la dépréciation a la réputation
      d''une formalité comptable, quelque chose qui vit dans un tableur que personne n''ouvre avant que
      l''auditeur ne le demande. Cette réputation est fausse, et elle coûte de l''argent réel aux
      entreprises.</p>

      <p>Voici un tour d''horizon en langage clair de ce qu''est réellement la dépréciation, pourquoi
      elle mérite plus d''attention qu''elle n''en reçoit habituellement, et comment y réfléchir d''une
      manière qui tient la route quand quelqu''un vous demande de défendre le chiffre.</p>

      <h3>Pourquoi ce n''est pas qu''un exercice comptable</h3>
      <p>La dépréciation est classée sous « le problème de la finance », ce qui sous-estime son
      utilité réelle. Une valeur comptable actuelle et précise alimente directement des décisions
      qui n''ont rien à voir avec la saison fiscale :</p>
      <ul>
        <li><strong>La budgétisation.</strong> Si vous ne savez pas ce que votre parc vaut
        réellement aujourd''hui, vous ne pouvez pas prévoir les dépenses de remplacement de l''année
        prochaine — vous devinez, et les suppositions ont tendance à être optimistes.</li>
        <li><strong>L''assurance.</strong> Les sinistres et les niveaux de couverture se négocient
        sur la valeur de rachat réelle, pas la valeur sentimentale ni le chiffre d''une facture vieille
        de cinq ans.</li>
        <li><strong>La décision réparer-ou-remplacer.</strong> Vous ne pouvez tout simplement pas
        bien prendre cette décision sans connaître la valeur actuelle — c''est l''autre moitié de
        la comparaison, aux côtés du coût de réparation. Nous avons rédigé un cadre complet pour
        cette décision <a href="/blog/repair-or-replace-decision-framework">ici</a> si vous ne
        l''avez pas encore vu.</li>
        <li><strong>Vendre ou reprendre de l''équipement.</strong> Une valeur comptable défendable est
        votre position d''ouverture dans cette négociation, pas une réflexion après coup une fois
        qu''un acheteur la demande.</li>
      </ul>
      <p>Traitez la dépréciation comme un chiffre vivant qui change ce que vous feriez aujourd''hui,
      et elle cesse d''être de la paperasse.</p>

      <h3>L''idée en une phrase</h3>
      <p>La dépréciation n''est pas « l''âge de cette chose ». C''est une estimation de la quantité de
      valeur économique d''un actif déjà consommée, fondée sur l''hypothèse que la valeur décline de
      manière prévisible d''un prix d''achat jusqu''à une valeur résiduelle (de rebut) sur sa durée de
      vie utile.</p>

      <p>La version la plus simple de cette estimation — la <strong>dépréciation
      linéaire</strong> — répartit ce déclin uniformément sur chaque année. Prenez un générateur
      de 12 000 $ avec une durée de vie utile de 8 ans et une valeur résiduelle de 10 % (1 200 $ une
      fois entièrement déprécié) :</p>

      <div class="not-prose" style="background:#F4F7FA;border-radius:14px;padding:1.25rem 1.5rem;margin:1.5rem 0;font-family:ui-monospace,monospace;font-size:0.92rem;">
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #E2E8F0;"><span style="color:#64748B;">Base amortissable</span><span>12 000 $ − 1 200 $ = 10 800 $</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #E2E8F0;"><span style="color:#64748B;">Dépréciation annuelle</span><span>10 800 $ ÷ 8 ans = <strong>1 350 $ / an</strong></span></div>
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;"><span style="color:#64748B;">Valeur comptable après 3 ans</span><span style="color:#1A4D8F;font-weight:700;">12 000 $ − (1 350 $ × 3) = 7 950 $</span></div>
      </div>

      <p>C''est tout — c''est l''intégralité du calcul. Aucune macro de tableur nécessaire. Si vous
      voulez l''essayer avec vos propres chiffres tout de suite plutôt que de nous croire sur parole
      pour l''arithmétique, la documentation du
      <a href="/docs/smart-depreciation-engine">Moteur de dépréciation intelligent</a> intègre un
      calculateur en direct directement sur la page, utilisant exactement cette formule.</p>

      <h3>Là où la méthode linéaire cesse discrètement d''être honnête</h3>
      <p>L''hypothèse de la méthode linéaire — une usure identique chaque année — est un point
      de départ raisonnable et une description assez médiocre de la façon dont la plupart des
      équipements vieillissent réellement. Deux générateurs achetés le même jour, même modèle, même
      prix, peuvent valoir des montants très différents trois ans plus tard selon ce qui leur est
      réellement arrivé :</p>

      <img src="/blog/depreciation-curves-diagram.svg" alt="Graphique comparant la dépréciation linéaire aux courbes d''usage réel léger et intensif" style="width:100%;border-radius:16px;margin:1.5rem 0;" />

      <p>Une unité utilisée légèrement, entretenue selon le calendrier, gardée dans un endroit sec
      et climatisé, conserve plus de valeur que ne le prédit l''estimation linéaire. Une unité
      utilisée intensément, exposée à l''air salin ou à la poussière, avec un entretien qui a manqué
      quelques fois — perd de la valeur plus vite qu''une ligne droite ne l''admet. Les deux sont
      décrites de façon identique par un tableur qui ne connaît que « prix d''achat » et « années de
      possession ».</p>

      <p>C''est exactement l''écart que la <a href="/docs/ai-adaptive-depreciation-in-depth">méthode de
      dépréciation Adaptatif IA</a> de TraceHub est conçue pour combler — elle ajuste le taux de
      dépréciation en utilisant l''intensité d''usage réelle, l''historique de maintenance, les
      conditions environnementales, et (quand vous l''avez) la valeur de marché actuelle, plutôt que
      de supposer que chaque actif d''une catégorie vieillit de manière identique. Si vous êtes
      curieux du menu complet des options, y compris les méthodes basées sur le temps (linéaire,
      solde dégressif, dégressif double, somme des chiffres des années) et les méthodes basées sur
      l''usage (unités de production, heures machine, kilométrage), nous avons documenté les
      mathématiques derrière <a href="/docs/time-based-depreciation-methods">chaque méthode basée
      sur le temps</a> et <a href="/docs/usage-based-depreciation-methods">chaque méthode basée sur
      l''usage</a> en détail. Il existe aussi une option vraiment utile si aucune des méthodes
      intégrées ne correspond à votre situation : vous pouvez
      <a href="/docs/writing-custom-depreciation-formulas">rédiger votre propre formule de
      dépréciation</a> en utilisant les propres variables de votre organisation.</p>

      <h3>Quatre erreurs que nous constatons constamment</h3>
      <p>Aucune n''est exotique — elles sont simplement faciles à commettre une fois que la
      dépréciation devient une corvée annuelle plutôt qu''un chiffre vivant.</p>
      <p><strong>1. Utiliser le prix d''achat d''origine pour toujours.</strong> Si la valeur
      marchande réelle d''un actif a bougé de manière significative — à la hausse ou à la
      baisse — et que personne ne met à jour l''entrée, chaque calcul en aval hérite discrètement
      d''une hypothèse obsolète.</p>
      <p><strong>2. Ignorer entièrement la valeur résiduelle.</strong> Supposer qu''un actif se
      déprécie jusqu''à zéro surestime la perte et peut fausser une comparaison
      réparer-versus-remplacer dans la mauvaise direction — la plupart des équipements valent
      encore quelque chose même entièrement dépréciés sur le papier.</p>
      <p><strong>3. Traiter « déprécié » et « sans valeur » comme la même chose.</strong> Un actif
      entièrement déprécié sur les livres peut encore accomplir un travail réel et précieux. La
      valeur comptable et la valeur opérationnelle sont liées, pas identiques.</p>
      <p><strong>4. N''y penser qu''une fois par an.</strong> Au moment où un examen annuel révèle un
      actif problématique, vous avez généralement déjà absorbé des mois d''une mauvaise décision —
      une réparation qui n''aurait pas dû être approuvée, un remplacement retardé trop longtemps. Un
      chiffre qui se met à jour dès l''arrivée de nouvelles données capte cela pendant qu''il est
      encore temps d''agir.</p>

      <h3>La vue d''ensemble : la dépréciation alimente tout le reste</h3>
      <p>La valeur comptable n''est pas juste un chiffre qui dort tranquillement dans un rapport. Dans
      TraceHub, c''est l''une des sept entrées derrière la recommandation
      Garder/Réparer/Vendre/Déclasser/Remplacer du
      <a href="/docs/disposal-intelligence-engine">Moteur d''intelligence de mise au rebut</a>, et
      elle remonte dans le chiffre global de <a href="/docs/fleet-intelligence-formulas-explained">
      Risque de capital</a> de votre parc sur le tableau de bord — l''exposition réelle en
      dollars qui se trouve dans un équipement déjà en mauvais état. Obtenez le chiffre sous-jacent
      correctement, et tout ce qui est construit dessus devient plus fiable en même temps.</p>

      <p>Si vous estimez actuellement cela une fois par an dans un tableur, ou pas du tout, les dix
      premiers actifs sont gratuits à enregistrer et suivre pendant trente jours — aucune carte
      requise. La dépréciation se calcule d''elle-même dès que vous saisissez un prix d''achat.</p>
    ', '/blog/depreciation-explained-cover.svg', 'Équipe TraceHub', '2026-08-04T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'understanding-asset-depreciation' AND locale = 'fr');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'be0af874-48f6-53e3-8ab9-f45eb46e4660', 'Bienvenido a TraceHub Inventory', 'welcome-to-tracehub-inventory', 'es', 'Por qué creamos una plataforma de gestión de activos alrededor de una idea simple: no debería necesitar hardware costoso ni una maratón de hojas de cálculo para saber lo que posee.', '
      <p>Toda empresa que posee equipos físicos termina enfrentando el mismo problema: nadie puede
      afirmar con confianza qué posee exactamente, dónde está, ni cuánto vale. No por negligencia —
      por acumulación. Una hoja de cálculo iniciada hace tres años con cuarenta filas crece
      silenciosamente hasta cuatro mil, la mitad sin verificar, algunas describiendo equipo que fue
      vendido, perdido o dado de baja hace un año sin que nadie actualizara la hoja.</p>

      <p>TraceHub Inventory existe porque creemos que ese problema se puede resolver sin comprar
      hardware, sin contratar un administrador de activos a tiempo completo, y sin tratar la
      depreciación como una tarea contable anual. Esta publicación es una introducción a cómo
      pensamos el problema, y una explicación en lenguaje sencillo de cómo funciona realmente la
      plataforma.</p>

      <h3>Los tres puntos de falla del seguimiento tradicional de activos</h3>
      <p>Casi todas las organizaciones con las que hemos hablado sobre el seguimiento de equipos
      chocan con los mismos tres muros, generalmente en este orden:</p>
      <p><strong>La visibilidad se degrada con el tiempo.</strong> Una hoja de cálculo o un registro
      en papel es preciso el día que se crea y cada vez menos preciso a partir de ahí. No hay ningún
      mecanismo que obligue a actualizarlo cuando un activo se mueve, se reasigna o se avería — así
      que el registro y la realidad se distancian hasta que alguien lo nota durante una auditoría,
      generalmente de la manera más difícil.</p>
      <p><strong>La depreciación se convierte en una suposición.</strong> Sin un sistema que haga el
      cálculo automáticamente, los valores en libros se ignoran por completo o se estiman una vez al
      año en una fórmula de hoja de cálculo apresurada en la que nadie confía del todo. Las decisiones
      de reparar o reemplazar terminan basándose en instinto en lugar de un número real.</p>
      <p><strong>El hardware de seguimiento es costoso de justificar.</strong> Los lectores RFID y
      los rastreadores GPS resuelven problemas reales, pero el costo inicial y el esfuerzo de
      instalación los ponen fuera del alcance de la mayoría de las operaciones pequeñas y medianas —
      precisamente el segmento que más lucha con la visibilidad desde el principio.</p>

      <h3>Cómo aborda TraceHub cada uno de estos puntos</h3>
      <p>No nos propusimos crear una hoja de cálculo más inteligente. Construimos la plataforma
      alrededor de tres mecanismos específicos, cada uno dirigido directamente a uno de esos puntos
      de falla.</p>

      <img src="/blog/asset-lifecycle.svg" alt="Ciclo de vida del activo: Registrar, Rastrear, Depreciar, Dar de baja" style="width:100%;border-radius:16px;margin:1.5rem 0;" />

      <p><strong>Ubicación en tiempo real, desde la cámara de un teléfono.</strong> Cada activo recibe
      un código QR único en el momento de su registro. Defina sus puntos de control — un almacén,
      una sucursal, un sitio de trabajo — y cualquier miembro del equipo puede escanear un activo
      para registrar su entrada o salida usando la cámara que ya lleva consigo. Sin hardware lector,
      sin instalación, sin tarifa de seguimiento por unidad. El historial de ubicación se actualiza en
      el instante en que ocurre un escaneo, no cuando alguien recuerda actualizar una hoja.</p>

      <p><strong>Depreciación calculada automáticamente, no estimada una vez al año.</strong> Cada
      categoría de activo lleva un perfil de vida útil y valor de rescate. En el momento en que
      ingresa un precio de compra al registrar un activo, TraceHub calcula la depreciación lineal de
      inmediato: valor en libros actual, depreciación anual y una fecha de baja sugerida. Como ejemplo
      concreto: una laptop de $500 con una vida útil de 5 años y un valor de rescate del 10% se
      deprecia $90 al año — tres años después, su valor en libros se sitúa en $230, calculado en el
      instante en que consulta el activo, no reconstruido al final del año.</p>

      <p><strong>Una estructura que crece con la organización, no en su contra.</strong> Super Admin,
      Administrador de la empresa, Gerente y Personal ven exactamente lo que su rol necesita. Las
      asignaciones registran quién tiene actualmente un activo — ya sea un empleado o un contacto
      externo — con recordatorios automáticos tres días antes de que algo deba devolverse, y de
      nuevo el mismo día. Cada escaneo, edición y asignación queda registrado en un único historial de
      auditoría, de modo que "quién tuvo esto por última vez" deja de ser un misterio.</p>

      <h3>Para quién es realmente esto</h3>
      <p>Construimos TraceHub pensando en un tipo específico de organización: una con activos físicos
      reales — laptops, vehículos, generadores, herramientas, equipo de red — distribuidos en más
      de una ubicación, gestionados por más de una persona, donde el sistema informal (una hoja de
      cálculo compartida, un grupo de WhatsApp, la memoria institucional) ha comenzado a fallar. Las
      empresas de logística, los operadores de servicios de campo, los departamentos de TI, las
      consultoras con flotas de equipo, y las operaciones minoristas multi-sucursal tienden a sentir
      esto con más fuerza.</p>

      <p>Si actualmente rastrea su equipo en una sola hoja de cálculo que solo una persona realmente
      entiende, ese suele ser el momento en que vale la pena resolverlo en serio — antes de que un
      activo desaparezca, no después.</p>

      <h3>Lo que viene</h3>
      <p>Esta plataforma está en desarrollo activo. Los informes, las integraciones y la automatización
      son áreas que seguimos construyendo, y escribiremos aquí sobre cada adición significativa a
      medida que se lance — no como un ejercicio de marketing, sino como un relato honesto de lo que
      realmente es nuevo y por qué lo construimos de esa manera.</p>

      <p>Si está lidiando con alguno de los problemas anteriores, los primeros diez activos son
      gratuitos durante treinta días, sin necesidad de tarjeta para comenzar. Nos gustaría
      sinceramente saber qué opina.</p>
    ', '/blog/welcome-cover.svg', 'Equipo TraceHub', '2026-08-01T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'welcome-to-tracehub-inventory' AND locale = 'es');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT 'e83cdbae-bc0a-5123-be87-f0880f55747b', '¿Reparar o reemplazar? Un marco práctico para la decisión que todo gestor de activos termina enfrentando', 'repair-or-replace-decision-framework', 'es', 'La mayoría de las decisiones de "reparar o reemplazar" se toman por instinto y a favor de quien grita más fuerte en la reunión. Aquí hay un marco que reemplaza las suposiciones con números que realmente puede defender.', '
      <p>En algún lugar de toda organización con equipo físico, hay ahora mismo un generador, un
      montacargas o un vehículo de flota esperando en una cola de reparación mientras alguien decide
      si vale la pena repararlo de nuevo. La decisión generalmente se toma de una de tres maneras:
      gana quien grita más fuerte en la reunión, el equipo de mantenimiento lo repara porque es su
      trabajo y nadie le dijo lo contrario, o se pospone otro trimestre porque nadie quiere asumir el
      gasto de capital. Ninguna de esas es realmente una decisión — son una opción por defecto.</p>

      <p>Este es un problema genuinamente difícil de razonar por instinto, porque la respuesta real
      depende de combinar números que viven en diferentes departamentos y rara vez terminan en la
      misma hoja de cálculo: cuánto vale realmente el activo hoy, cuánto le ha costado en reparaciones
      hasta ahora, qué tan probable es que vuelva a fallar pronto, y cuánto costaría un reemplazo. Esta
      publicación recorre un marco para combinar correctamente esos números — el mismo que terminamos
      integrando directamente en el motor de inteligencia de baja de TraceHub, porque seguíamos
      haciendo este cálculo a mano para nuestro propio equipo y nos cansamos de reconstruir la hoja de
      cálculo cada vez.</p>

      <h3>Por qué "todavía funciona" es la pregunta equivocada</h3>
      <p>El instinto con equipo envejecido es preguntar "¿todavía funciona?" y seguir reparando
      mientras la respuesta sea sí. Esa es la pregunta equivocada, por una razón simple: casi
      cualquier cosa se puede mantener funcionando con suficiente dinero y suficiente tiempo de
      inactividad. La pregunta correcta es si seguir reparándolo es un buen uso del dinero comparado
      con la alternativa — y eso requiere comparar números reales, no sensaciones.</p>

      <p>Hay cinco factores que realmente importan, y las decisiones por instinto típicamente solo
      consideran uno o dos:</p>

      <p><strong>1. La edad en relación con la vida útil esperada.</strong> Un montacargas de cinco
      años con una vida útil esperada de siete años está en una posición muy diferente al mismo
      montacargas en su noveno año. Esto suena obvio, pero se ignora con frecuencia en la práctica —
      los equipos de mantenimiento a menudo no tienen acceso fácil a cuál es la "vida útil esperada"
      para una categoría de activo determinada, por lo que ese número nunca entra en la conversación.</p>

      <p><strong>2. El gasto acumulado de mantenimiento y reparación, medido contra el costo de
      reemplazo — no contra el precio de compra original.</strong> Este es el error más común que
      vemos. Un activo comprado por $8,000 hace cinco años podría costar $12,000 reemplazarlo hoy tras
      la inflación y el movimiento cambiario. Si ya ha gastado $6,000 manteniendo el antiguo en
      funcionamiento, comparar esos $6,000 con el precio original de $8,000 hace que parezca casi un
      punto de equilibrio. Compararlo con el costo de reemplazo real de $12,000 cuenta una historia
      muy diferente: está a mitad de camino del precio de una unidad nueva, en una máquina que ya es
      vieja.</p>

      <p><strong>3. La frecuencia de reparación, no solo el costo de reparación.</strong> Una máquina
      que ha necesitado tres reparaciones en los últimos seis meses le está diciendo algo que una
      cifra total en dólares no capta: está entrando en un patrón de fallas, no absorbiendo mala suerte
      puntual. La frecuencia es un indicador adelantado; el costo acumulado es uno rezagado. Para
      cuando el indicador rezagado se ve mal, el adelantado generalmente ya llevaba un tiempo
      parpadeando.</p>

      <p><strong>4. La salud y condición actuales</strong> — no solo la edad y el historial de
      reparaciones, sino una evaluación real del estado actual del equipo: puntuaciones de inspección,
      evaluaciones de técnicos, entorno operativo (un generador que funciona en un sitio costero
      polvoriento y de alta corrosión se desgasta más rápido que una unidad idéntica en un almacén con
      clima controlado, independientemente de la edad).</p>

      <p><strong>5. Qué tan crítico es el activo para las operaciones.</strong> Un generador de
      respaldo que rara vez se usa tolera una decisión de reparar o reemplazar más lenta que el único
      vehículo de reparto del que depende diariamente una pequeña operación logística. La criticidad
      no cambia la matemática del costo, pero cambia cuánto riesgo de ciclo de reparación puede
      tolerar mientras se toma la decisión.</p>

      <h3>Un ejemplo práctico</h3>
      <p>Tomemos una camioneta mediana usada para entregas de campo, comprada hace cuatro años por
      $28,000, con una vida útil típica de 8 años para esa clase de vehículo. Durante el último año
      ha necesitado tres reparaciones no programadas que suman $4,200. El costo de reemplazo actual
      para un vehículo nuevo equivalente es de $34,000 (los precios de esa clase han subido desde la
      compra original). Su valor en libros actual, tras cuatro años de depreciación, se sitúa
      alrededor de $14,000.</p>

      <p>Analicemos los cinco factores: está en el 50% de su vida útil esperada (aún no es una señal
      fuerte por sí sola), pero $4,200 en reparaciones en un solo año contra un costo de reemplazo de
      $34,000 es el 12% del valor de reemplazo gastado en doce meses — una cifra significativa por sí
      misma, y una tendencia preocupante si se repite. Tres reparaciones en seis meses son un patrón
      de frecuencia, no un hecho aislado. Si una inspección reciente también señaló una condición en
      declive, eso hace que cuatro de los cinco factores apunten en la misma dirección. La conclusión
      no es "todavía funciona, así que sigamos" — es "el patrón indica que este es el año para
      planificar el reemplazo, no esperar a que una falla en carretera fuerce la decisión".</p>

      <p>Note lo que hizo esto posible: no una sola señal de alarma dramática, sino varias señales
      moderadas que convergen. Ese es exactamente el tipo de patrón que las decisiones por instinto
      pasan por alto, porque ningún número por sí solo parece lo suficientemente alarmante como para
      plantearse.</p>

      <h3>Convertir esto en una puntuación repetible, no en un análisis puntual</h3>
      <img src="/blog/disposal-score-breakdown.svg" alt="Gráfico circular del desglose de la Puntuación de Preparación para Baja: Edad 25%, Costo de mantenimiento 20%, Depreciación 15%, Frecuencia de reparación 15%, Salud 10%, Valor de mercado 10%, Criticidad 5%" style="width:100%;border-radius:16px;margin:1.5rem 0;background:#fff;" />
      <p>El marco anterior funciona bien como ejercicio puntual para un solo activo. Se desmorona a
      escala — nadie vuelve a ejecutar un análisis manual de cinco factores cada vez que un activo
      necesita una reparación en una flota de 200 vehículos y máquinas. Esa es la razón real por la
      que construimos el motor de inteligencia de baja de TraceHub como una puntuación permanente en
      lugar de un informe que se genera bajo demanda: cada activo obtiene una Puntuación de
      Preparación para Baja en vivo (0-100), recalculada automáticamente a medida que llegan nuevos
      registros de mantenimiento, reparaciones e inspecciones, ponderada según la edad (25%), la
      depreciación (15%), el costo de mantenimiento relativo al valor de reemplazo (20%), la
      frecuencia de reparación (15%), la puntuación de salud (10%), el valor de mercado actual (10%) y
      la criticidad para el negocio (5%).</p>

      <p>Las ponderaciones no son arbitrarias — reflejan que el costo de mantenimiento relativo al
      valor de reemplazo y la edad son las dos señales más pesadas en la práctica, con la frecuencia de
      reparación muy cerca detrás, lo cual coincide con lo que realmente mostró el ejemplo práctico
      anterior. Cuando la puntuación cruza un umbral, el sistema no solo marca el activo — recomienda
      una acción específica (reparar, vender o desechar) y un plazo realista, y el resumen ejecutivo
      está escrito en lenguaje sencillo en lugar de una puntuación cruda: "El costo de reparación
      excede el beneficio operativo esperado; reemplazar dentro de 3 meses" es una frase con la que un
      gerente no técnico puede actuar de inmediato.</p>

      <h3>Lo que la mayoría de los marcos pasan por alto: ¿realmente se cumplió la recomendación?</h3>
      <p>Todo modelo de puntuación termina siendo ignorado alguna vez — un gerente decide seguir
      reparando un activo que el sistema marcó, por razones que pueden ser perfectamente válidas
      (calendario de flujo de caja, una renovación de flota planificada para el próximo trimestre, un
      vehículo genuinamente todavía confiable a pesar de los números). Esa es una decisión de negocio
      legítima, no un fallo del sistema. Pero vale la pena rastrear realmente qué sucede después: ¿el
      activo terminó fallando poco después de que se ignoró la recomendación, o siguió funcionando
      bien durante otro año?</p>

      <p>Construimos este bucle de retroalimentación directamente en TraceHub en lugar de dejarlo como
      una pregunta sin respuesta: cada vez que se rechaza una recomendación de baja, el sistema anota
      discretamente el conteo de incidentes del activo en ese momento, y verifica más tarde si siguió
      una falla real. Con el tiempo, esto construye una respuesta honesta y específica de la empresa
      a "qué tan confiables son estas recomendaciones para nosotros, específicamente" — no una
      afirmación de marketing sobre la precisión de la IA, sino un número real y auditable derivado de
      lo que realmente sucedió después de decisiones pasadas, que luego retroalimenta cuánto peso
      reciben las futuras recomendaciones.</p>

      <h3>La conclusión</h3>
      <p>No necesita un sistema sofisticado para tomar mejores decisiones de reparar o reemplazar —
      necesita observar consistentemente juntos el costo de reemplazo (no el precio original), la
      frecuencia de reparación (no solo el gasto total) y la condición actual, en lugar de recurrir
      por defecto a "todavía funciona". El sistema simplemente hace que eso sea consistente y
      automático, en lugar de algo que alguien tiene que recordar hacer correctamente cada vez, para
      cada activo, en toda una flota.</p>
    ', '/blog/repair-replace-cover.svg', 'Equipo TraceHub', '2026-08-02T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'repair-or-replace-decision-framework' AND locale = 'es');

INSERT INTO blog_posts (id, title, slug, locale, excerpt, bodyHtml, coverImageUrl, authorName, publishedAt, isPublished, createdAt, updatedAt)
SELECT '0658de13-4653-5aff-813c-e463a8592bd9', 'La depreciación no tiene que ser un misterio: lo que su equipo realmente vale hoy', 'understanding-asset-depreciation', 'es', 'Una guía en lenguaje sencillo sobre lo que realmente mide la depreciación, un ejemplo completo con números reales, y los cuatro errores que distorsionan silenciosamente el número en la mayoría de las empresas.', '
      <p>Pregúntele a un gerente de instalaciones cuánto vale su generador de cinco años, y
      generalmente obtendrá una de dos respuestas. Un número confiado que resulta ser el precio de
      compra original sin ningún ajuste, o un honesto encogimiento de hombros. Ninguna es realmente
      su culpa — la depreciación tiene la reputación de ser una formalidad contable, algo que
      vive en una hoja de cálculo que nadie abre hasta que el auditor la pide. Esa reputación es
      incorrecta, y le está costando dinero real a las empresas.</p>

      <p>Este es un recorrido en lenguaje sencillo sobre qué es realmente la depreciación, por qué
      merece más atención de la que normalmente recibe, y cómo pensar en ella de una manera que se
      sostenga cuando alguien le pida que defienda el número.</p>

      <h3>Por qué esto no es solo un ejercicio contable</h3>
      <p>La depreciación se archiva bajo «el problema de finanzas», lo que subestima para
      qué realmente sirve. Un valor en libros actual y preciso alimenta directamente decisiones que
      no tienen nada que ver con la temporada de impuestos:</p>
      <ul>
        <li><strong>Presupuestación.</strong> Si no sabe cuánto vale realmente su flota hoy, no
        puede pronosticar el gasto de reemplazo del próximo año — está adivinando, y las
        suposiciones tienden a ser optimistas.</li>
        <li><strong>Seguros.</strong> Los reclamos y niveles de cobertura se negocian sobre el valor
        real en efectivo, no el valor sentimental ni el número de una factura de hace cinco años.</li>
        <li><strong>La decisión de reparar o reemplazar.</strong> Genuinamente no puede tomar esa
        decisión bien sin conocer el valor actual — es la otra mitad de la comparación, junto
        con el costo de reparación. Escribimos un marco completo para esa decisión
        <a href="/blog/repair-or-replace-decision-framework">aquí</a> si aún no lo ha visto.</li>
        <li><strong>Vender o entregar equipo a cambio de otro.</strong> Un valor en libros
        defendible es su posición de apertura en esa negociación, no una ocurrencia tardía una vez
        que un comprador lo pregunta.</li>
      </ul>
      <p>Trate la depreciación como un número vivo que cambia lo que haría hoy, y deja de ser
      papeleo.</p>

      <h3>La idea en una frase</h3>
      <p>La depreciación no es «qué tan viejo es esto». Es una estimación de cuánto valor
      económico de un activo ya se ha consumido, basada en la suposición de que el valor disminuye
      de manera predecible desde un precio de compra hasta un valor residual (de rescate) durante su
      vida útil.</p>

      <p>La versión más simple de esa estimación — la <strong>depreciación en línea
      recta</strong> — distribuye esa disminución de manera uniforme en cada año. Tome un
      generador de $12,000 con una vida útil de 8 años y un valor residual del 10% ($1,200 una vez
      completamente depreciado):</p>

      <div class="not-prose" style="background:#F4F7FA;border-radius:14px;padding:1.25rem 1.5rem;margin:1.5rem 0;font-family:ui-monospace,monospace;font-size:0.92rem;">
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #E2E8F0;"><span style="color:#64748B;">Base depreciable</span><span>$12,000 − $1,200 = $10,800</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;border-bottom:1px solid #E2E8F0;"><span style="color:#64748B;">Depreciación anual</span><span>$10,800 ÷ 8 años = <strong>$1,350 / año</strong></span></div>
        <div style="display:flex;justify-content:space-between;padding:0.4rem 0;"><span style="color:#64748B;">Valor en libros después de 3 años</span><span style="color:#1A4D8F;font-weight:700;">$12,000 − ($1,350 × 3) = $7,950</span></div>
      </div>

      <p>Eso es todo — ese es el cálculo completo. No se necesita ninguna macro de hoja de
      cálculo. Si quiere probarlo con sus propios números ahora mismo en lugar de confiar en
      nuestra palabra sobre la aritmética, la documentación del
      <a href="/docs/smart-depreciation-engine">Motor de depreciación inteligente</a> tiene una
      calculadora en vivo integrada directamente en la página, usando exactamente esta fórmula.</p>

      <h3>Dónde la línea recta deja de ser honesta, silenciosamente</h3>
      <p>La suposición de la línea recta — desgaste idéntico cada año — es un punto de
      partida razonable y una descripción bastante pobre de cómo realmente envejece la mayoría del
      equipo. Dos generadores comprados el mismo día, mismo modelo, mismo precio, pueden valer
      cantidades muy diferentes tres años después dependiendo de lo que realmente les pasó:</p>

      <img src="/blog/depreciation-curves-diagram.svg" alt="Gráfico que compara la depreciación en línea recta con las curvas de uso real ligero e intensivo" style="width:100%;border-radius:16px;margin:1.5rem 0;" />

      <p>Una unidad usada ligeramente, mantenida según lo programado, guardada en un lugar seco y
      climatizado, conserva más valor del que predice la estimación en línea recta. Una unidad usada
      intensamente, expuesta al aire salino o al polvo, con un mantenimiento que falló algunas
      veces — pierde valor más rápido de lo que una línea recta admite. Ambas se describen de
      manera idéntica en una hoja de cálculo que solo conoce «precio de compra» y «años
      de propiedad».</p>

      <p>Esta es exactamente la brecha que el <a href="/docs/ai-adaptive-depreciation-in-depth">
      método de depreciación Adaptativo IA</a> de TraceHub está diseñado para cerrar — ajusta la
      tasa de depreciación usando la intensidad de uso real, el historial de mantenimiento, las
      condiciones ambientales, y (cuando lo tiene) el valor de mercado actual, en lugar de suponer
      que cada activo de una categoría envejece de manera idéntica. Si tiene curiosidad sobre el menú
      completo de opciones, incluyendo los métodos basados en el tiempo (línea recta, saldo
      decreciente, doble saldo decreciente, suma de dígitos de los años) y los métodos basados en el
      uso (unidades de producción, horas máquina, kilometraje), hemos documentado las matemáticas
      detrás de <a href="/docs/time-based-depreciation-methods">cada método basado en el
      tiempo</a> y <a href="/docs/usage-based-depreciation-methods">cada método basado en el
      uso</a> en detalle. También hay una opción genuinamente útil si ninguno de los métodos
      integrados se ajusta a su situación: puede
      <a href="/docs/writing-custom-depreciation-formulas">escribir su propia fórmula de
      depreciación</a> usando las propias variables de su organización.</p>

      <h3>Cuatro errores que vemos constantemente</h3>
      <p>Ninguno es exótico — simplemente son fáciles de cometer una vez que la depreciación se
      convierte en una tarea anual en lugar de un número vivo.</p>
      <p><strong>1. Usar el precio de compra original para siempre.</strong> Si el valor de mercado
      real de un activo se ha movido significativamente — hacia arriba o hacia abajo — y
      nadie actualiza la entrada, cada cálculo posterior hereda silenciosamente una suposición
      obsoleta.</p>
      <p><strong>2. Ignorar el valor residual por completo.</strong> Suponer que un activo se
      deprecia a cero sobrestima la pérdida y puede distorsionar una comparación de
      reparar-versus-reemplazar en la dirección equivocada — la mayoría del equipo aún vale algo
      incluso completamente depreciado en papel.</p>
      <p><strong>3. Tratar «depreciado» y «sin valor» como lo mismo.</strong> Un
      activo completamente depreciado en los libros aún puede estar haciendo un trabajo real y
      valioso. El valor en libros y el valor operativo están relacionados, no son idénticos.</p>
      <p><strong>4. Pensarlo solo una vez al año.</strong> Para cuando una revisión anual revela un
      activo problemático, generalmente ya ha absorbido meses de una mala decisión — una
      reparación que no debería haberse aprobado, un reemplazo que se retrasó demasiado. Un número
      que se actualiza en el momento en que llegan nuevos datos detecta esto mientras todavía hay
      tiempo para actuar.</p>

      <h3>El panorama general: la depreciación alimenta todo lo demás</h3>
      <p>El valor en libros no es solo un número que descansa tranquilamente en un informe. En
      TraceHub, es una de las siete entradas detrás de la recomendación
      Mantener/Reparar/Vender/Desguazar/Reemplazar del
      <a href="/docs/disposal-intelligence-engine">Motor de inteligencia de baja</a>, y se acumula
      en la cifra general de <a href="/docs/fleet-intelligence-formulas-explained">Riesgo de
      capital</a> de su flota en el tablero — la exposición real en dólares que se encuentra en
      equipo que ya está en mal estado. Obtenga bien el número subyacente, y todo lo que se
      construye sobre él se vuelve más confiable junto con él.</p>

      <p>Si actualmente está estimando esto una vez al año en una hoja de cálculo, o no lo está
      estimando en absoluto, los primeros 10 activos son gratuitos para registrar y rastrear durante
      treinta días — sin necesidad de tarjeta. La depreciación se calcula sola en el momento en
      que ingresa un precio de compra.</p>
    ', '/blog/depreciation-explained-cover.svg', 'Equipo TraceHub', '2026-08-04T00:00:00.000Z', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE slug = 'understanding-asset-depreciation' AND locale = 'es');

-- Privacy-preserving public comment rate limit: stores only a SHA-256 IP hash.
CREATE TABLE IF NOT EXISTS blog_comment_rate_limits (
  ipHash TEXT PRIMARY KEY,
  windowStartedAt INTEGER NOT NULL,
  requestCount INTEGER NOT NULL DEFAULT 0
);
