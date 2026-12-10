const C = {
  bio: 'Mid-life biology changes don’t just affect how you feel. They change what your skin has to work with. Three things shift under the surface: the energy skin cell',
  sent: 'We all have a sentence ready. It closes the question before it fully forms. This is a new series: the things we say instead, and what’s actually going on undern',
  study: 'We asked 28 women what they noticed, and scored it against where they started. We call it what it is: a consumer perception study.',
  finish: 'Most skincare is designed to never end. This one is designed to finish. \n\nThe Body Renewal Duo is an eight to sixteen week course: a serum first, an oil over it',
  two: 'Two formulas, because some of what skin uses dissolves in water and some only in oil.\nOne brings back the energy skin cells make less of at mid-life. One seals ',
  vanity: 'Caring about your skin in your 40s, 50s and beyond isn’t vanity. Perimenopause and menopause change skin. Noticing that something changed, and wanting to unders',
  lotion: 'If the lotion you’ve trusted for years suddenly feels like it does nothing, it’s not in your head. What’s changing is underneath. And it follows time, not choic',
  crepey: 'You moisturize every day. Still, the skin on the arms and chest looks thinner and more crepey.\n\nThrough midlife, several things change at once: how skin holds m',
};
const FB = (s) => `https://www.facebook.com/permalink.php?story_fbid=pfbid${s}&id=61593739592926`;
// platform, post_id, date, type, caption, permalink, reach, views, likes, saves
const P = [
  ['Facebook', '122125402431457986', '11-05', 'Image', 'bio', FB('0wagWnktmPaLjtuatJpHk8EFWDuqYAR9Czt4BNYLFYtAat7xBxgMACWYpSzWVAAsRl'), 4, 13, 0, 0],
  ['Facebook', '122126169567457986', '11-09', 'Image', 'sent', FB('028Qy4dUF6TbXz2EL928h7pi2D41u72QdnYXXFd3CzTEURC6zNT7sd26npLZdzRMSMl'), 2, 8, 0, 0],
  ['Facebook', '122126397195457986', '11-10', 'Image', 'study', FB('02fzrjEFonmbjMup7Z5MWRwZ7rLQieDcCnHHjKEArioX8VNZTrjmEh7g9m3cvKd79Dl'), 2, 7, 0, 0],
  ['Facebook', '122126577591457986', '11-11', 'Image', 'finish', FB('02bma9T4fyeoAc7MwmsYgCCuzgwSwSQwoggSR6tqHn6Scvy9N89cFGiuvNj5H4R9adl'), 2, 7, 0, 0],
  ['Facebook', '122126968515457986', '11-13', 'Image', 'two', FB('02BK3QCcRM4V6YE8jnE7d4MZ9wvcbfnDFWxjnYfeBgB7qk1kbpikoj9Kyfc88wVgsGl'), 2, 7, 0, 0],
  ['Facebook', '122128973007457986', '11-24', 'Image', 'vanity', FB('02NHdNZxmeXbpS6STit8XkcZttcRcSQq3u5wroVdJakt2bTPKmRCcjuMqGSa5StetCl'), 2, 7, 0, 0],
  ['Instagram', '17929894347425884', '11-05', 'Carousel', 'bio', 'https://www.instagram.com/p/DfXx0gLlMFx/', 18, 61, 4, 1],
  ['Instagram', '17992978008080215', '11-06', 'Reel', 'lotion', 'https://www.instagram.com/reel/DfavMpVPaCi/', 25, 42, 3, 0],
  ['Instagram', '18093695567216663', '11-09', 'Carousel', 'sent', 'https://www.instagram.com/p/DfiOyzClOKe/', 12, 35, 3, 0],
  ['Instagram', '18101249477411031', '11-18', 'Reel', 'crepey', 'https://www.instagram.com/reel/Df51p60vdQL/', 192, 224, 5, 0],
  ['Instagram', '18104781968387601', '11-11', 'Carousel', 'finish', 'https://www.instagram.com/p/DfnNtD4FF7a/', 13, 43, 3, 0],
  ['Instagram', '18106651997563170', '11-24', 'Image', 'vanity', 'https://www.instagram.com/p/DgI16Z4vrtN/', 10, 36, 3, 0],
  ['Instagram', '18116265104132209', '11-13', 'Image', 'two', 'https://www.instagram.com/p/DfsfaIOPQ6z/', 14, 40, 3, 0],
  ['Instagram', '18156333586543361', '11-10', 'Carousel', 'study', 'https://www.instagram.com/p/Dfk3RrSlGUP/', 13, 61, 4, 0],
];
export const part3 = {
  organic_posts: Object.fromEntries(P.map(([platform, post_id, d, type, cap, permalink, reach, views, likes, saves]) => [platform + '-' + post_id, {
    caption: C[cap], comments: 0, date: '2026-' + d, follows: 0, interactions: likes + saves, likes, link_clicks: 0, permalink, platform, post_id, reach, saves, shares: 0, source: 'upload', type, uploaded_at: '2026-12-04T13:45:00.000Z', views}])),
  organic_analysis: {current: {
    expected: ['Few comments: the audience is still forming', 'Reach close to the follower circle', 'Facebook stays small; Instagram leads for now'],
    headline: 'First month on Instagram: the base is forming, and Reels already show what travels.',
    month: 'November 2026',
    next: ['Turn the best carousel ideas into reels', 'Keep a steady 2 to 3 posts a week', 'Compare December with November, not with older brands'],
    note: 'If the 18 Nov reel also ran as an ad, part of its reach is paid.',
    stage: 'Launch month',
    stats: [{label: 'Instagram posts', note: 'first month live', value: '8'}, {label: 'Instagram reach', note: 'summed across posts', value: '297'}, {label: 'Best reel (18 Nov)', note: 'reached past followers', value: '192'}, {label: 'Views per person', note: 'best carousel: people swipe', value: '4.7'}, {label: 'First save', note: '5 Nov biology carousel', value: '1'}],
    worked: ['Reels reach past the follower circle', 'Carousels hold attention: people swipe through', 'The biology carousel earned the first save'],
  }},
};
