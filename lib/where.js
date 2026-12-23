// Content of the "Where we're at" section. Edit the text here.
// It is served by api/where.js behind VIEW_KEY: files in public/ can be read without the password, so don't move it there.
// {new}, {subs} and {reviews} are filled on the page with the dashboard's own numbers. Never write customer names, fees or investor topics here.
export default {
  written: '2026-12-23',

  stages: [
    {name: 'Understand', when: 'Aug 21 – Sep 28', text: 'The story, the customer and the way RYSN talks', state: 'done'},
    {name: 'Build', when: 'Oct 1 – Nov 17', text: 'Social, email, ads and tracking', state: 'done'},
    {name: 'Launch and learn', when: 'Since Nov 18', state: 'here', from: '2026-11-18', weeks: 8},
    {name: 'RYSNology', when: 'Planned for January', text: 'The full line, and one story that connects it', state: 'next'},
  ],

  north: {
    text: 'Women in midlife have been ignored for too long. RYSN gives them body care built for their biology, and the truth about how it works.',
    pillars: ['Be honest', 'Build community first', 'Work with the skin, not against it'],
  },
  nextUp: {
    title: 'Read the headline test',
    text: 'Once each ad passes 1,000 impressions. The winning headline moves on to the image test.',
    goto: 'learnings', link: 'See the test',
  },

  vision: [
    {label: 'Vision', title: 'Women in midlife stop hiding their skin', text: 'They feel comfortable showing their arms, chest and legs again.',
      quote: 'We have been ignored. Older women have been ignored for too long, right?', when: 'Rosalyn, Sep 7'},
    {label: 'Mission', title: 'Care for midlife skin, and explain it honestly', text: 'Teach first, build a community, and go to stores later.',
      quote: 'Don\'t lie to me, don\'t make promises you can\'t keep.', when: 'Rosalyn, Sep 7'},
    {label: 'Camila\'s role', title: 'Strategist and coach', text: 'Turn the vision into a clear message, test it with real people, and bring back what we learn so the next decision is easier.',
      quote: 'We\'ll learn together.', when: 'Rosalyn, Sep 2'},
  ],
  team: [
    ['Rosalyn', 'Vision, science and the final OK'], ['Camila', 'Strategy, ads, email and reading the data'],
    ['Delfi', 'Design and social'], ['Johann', 'Website and tracking'],
  ],

  learned: [
    {title: 'Her problem opens the door', text: 'Ads that name what she feels get more clicks than ads that show the product. Moisture leads on both channels.'},
    {title: 'It\'s a treatment, not a lotion', text: 'The Duo is for specific areas and a set time. That distinction now sits at the center of the message.'},
    {title: 'Too few women see it', text: 'Orders have held at about 2 a week since week 3. Women who don\'t know Rosalyn do buy, so reach comes next.'},
  ],

  before: [
    ['Message', 'A pitch deck, a business plan and a brand guide', 'One brand story, six audiences and seven message territories'],
    ['Social', 'A basic page, no plan', 'Instagram and Facebook active, with a monthly plan Rosalyn approves'],
    ['Email', 'Nothing automated', '8 email flows live'],
    ['Ads', 'None', 'Meta and ChatGPT, with a control to test against'],
    ['Data', 'No way to see what worked', 'One dashboard, updated every day'],
    ['Customers', 'A finished product and a study, no store yet', '{new} new customers, {subs} subscription orders, {reviews} reviews'],
  ],

  timeline: [
    {name: 'We meet', when: 'Aug 21 – Sep 6', text: 'A finished product and an independent study, with nobody connecting the pieces yet.',
      events: [['Aug 21', 'Johann introduces Rosalyn and Camila.'], ['Aug 27', 'First call. Rosalyn shares the deck, the plan and the brand guide.'], ['Sep 2', 'We agree on how to work: RYSN first, then the move to RYSNology.']],
      lesson: 'Deciding early who does what, and that Rosalyn approves before anything goes live, made the rest simpler.'},
    {name: 'We listen', when: 'Sep 7 – 28', text: 'One long interview became the brand story, the audience and the tone.',
      events: [['Sep 7', 'Kickoff and brand story interview.'], ['Sep 14', 'Strategy presented. The bottle size comes up as a real objection.'], ['Sep 21', 'Copy workshop. Rosalyn corrects a key idea: the Duo is a treatment.'], ['Sep 23', 'Delfi presents the mood board.'], ['Sep 28', 'Strategy closed, with seven message territories.']],
      lesson: 'Ask how the product is used before writing. We learned it was a treatment two weeks in, and had to correct the whole strategy.'},
    {name: 'We build', when: 'Oct 1 – Nov 17', text: 'The website goes online, and social, email, ads and tracking get built around it.',
      events: [['Oct 1', 'Instagram setup. We notice nobody is planning email.'], ['Oct 5', 'The RYSN website goes online. Email joins the plan.'], ['Oct 15', 'Rosalyn approves the first social plan and the email map.'], ['Oct 20', 'Rosalyn reviews every email. We stop promising 16 weeks, because the study measured 8.'], ['Oct 27', 'Rosalyn suggests trying ChatGPT Ads.'], ['Nov 3', 'A three month ad plan and 26 ideas written as hypotheses.'], ['Nov 9', 'The main email flows are live.'], ['Nov 17', 'Rosalyn asks to rethink the Meta ads.']],
      lesson: 'Plan email from day one, and look at the ads together sooner. The message changed the day before launch.'},
    {name: 'We launch', when: 'Nov 18 – 30', text: 'Meta and ChatGPT go live, and we start listening to people who don\'t know us.',
      events: [['Nov 18', 'Launch on both channels.'], ['Nov 25', 'First order from someone Rosalyn doesn\'t know.'], ['Nov 26', 'Rosalyn shares the new messaging framework, the plan for AI search and a 90 day plan.'], ['Nov 30', 'First results report and the December social plan.']],
      quote: 'We have a customer!! I got my first order from someone I don\'t know!!', lesson: 'Keep approved pieces apart from drafts. Mixing them in one folder was confusing.'},
    {name: 'We learn', when: 'December', text: 'We read the numbers every week and change one thing at a time.', open: true,
      events: [['Dec 4', 'First repeat order, with a subscription.'], ['Dec 9', 'We walk through the dashboard together.'], ['Dec 10', 'The dashboard goes online for Rosalyn.'], ['Dec 15', 'The headline test starts. ChatGPT goes to $50 a day.'], ['Dec 17', 'ChatGPT reports its first sale.']],
      lesson: 'Give each idea its own budget. Moisture took most of the Meta spend, so the other ads were barely seen.'},
  ],

  loops: [
    {said: 'The Meta ads “are just not sitting right with me.”', when: 'Nov 17', changed: 'We rebuilt them in a day around a headline Rosalyn proposed.', learned: 'It is still our strongest ad on both channels.'},
    {said: '“The Duo is a targeted treatment.”', when: 'Nov 17', changed: 'We stopped comparing it with body lotion.', learned: 'It also leaves room for the toner and the oil.'},
    {said: 'Is there “a way to tell how they got to the site?”', when: 'Nov 25', changed: 'We built this dashboard.', learned: 'We can read each channel, but orders still don\'t show their source.'},
    {said: 'Some pieces in the folder were new to Rosalyn.', when: 'Nov 25', changed: 'Final folders hold approved pieces only.', learned: 'A clear sign-off saves everyone a round of questions.'},
  ],

  built: [
    ['Brand strategy', ['Brand story and tone of voice', 'Six audiences and the persona Deb', 'Review of five competitors', 'Copy bank, video scripts and words to avoid']],
    ['Visual identity', ['Visual guide and mood board', 'Casting direction: real women, 45 to 65', 'Product, nature and texture images']],
    ['Social', ['Instagram and Facebook setup', 'First month plan and December deck', 'Carousels, stories, highlights and text reels']],
    ['Email', ['51 emails, for 13 flows and 3 campaigns', '8 flows live, win-back in draft', 'Five reusable templates']],
    ['Meta Ads', ['Ad system: 10 angles with their briefs', 'Launch campaign: Mirror, Moisture and Approach']],
    ['ChatGPT Ads', ['Account, pixel and purchase tracking', 'Three launch ads and four test headlines']],
    ['Tracking', ['Meta pixel connected to Shopify', 'Reviews and subscriptions connected to Klaviyo']],
    ['Reports', ['Launch report and weekly summaries', 'This dashboard']],
  ],

  missing: [
    ['Where each order comes from', 'Orders reach Shopify without a source.', 'Carry the ad link tags through to checkout.'],
    ['What people do on the site', 'We count page views, not people.', 'Install Clarity.'],
    ['A reason to come back', 'The win-back emails are still a draft.', 'Finish them and turn them on.'],
    ['New product photos', 'Labels are approved and the shoot is planned.', 'Use them on the site and in the ads.'],
  ],
  chances: [
    ['Reach more of the right women', 'The path to purchase works, but few people enter it.', 'Grow the winning headline and try new formats on Meta.'],
    ['Rosalyn on camera', 'Her own story is the one thing no other brand can copy.', '15 second videos, one idea each.'],
    ['Repeat purchase', 'A Duo lasts about 8 weeks, so the first customers will need another one soon.', 'Be useful to them before they run out.'],
    ['Proof', 'We have an independent study and real reviews, and no ad leads with them.', 'Ask for a review at 8 weeks and test a proof ad.'],
    ['Being the answer in AI search', 'The strategy and ten articles are already written.', 'Publish dryness, barrier and arms first.'],
    ['Talk again to people who visited', 'ChatGPT brings visits that we don\'t follow up.', 'Show them Meta ads.'],
    ['TikTok and creators', 'We haven\'t tried it.', 'A small pilot with the same founder videos.'],
  ],

  ahead: [
    ['Now', 'Read the headline test, record the founder videos and bring in more of the right women.'],
    ['January', 'RYSNology opens with the full line, and the whole story can be told.'],
    ['Later', 'Repeat purchase, community, and being the answer when she asks AI about her skin.'],
  ],
  close: {quote: 'Your skin is connected. Your skincare should be too.', when: 'Rosalyn, December'},
};
