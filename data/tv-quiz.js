/*
 * The Movie Geeks Guide: the TV mood matcher.
 * Six questions, eight mood profiles and three curated picks from The Movie Geeks 50.
 */

export const moodProfiles = [
  {
    id: 'comfort',
    name: 'Comfort watch',
    line: 'Warmth, familiar faces, low stakes.',
    description:
      'You want a show that feels like a favourite chair: kind without being soft, funny without being cruel, and happy to let you stay a while.',
    picks: [
      {
        rank: 28,
        why: 'A civic comedy about public service that chooses optimism without losing its edge. Leslie Knope\u2019s earnestness is the joke and the point.',
      },
      {
        rank: 13,
        why: 'A bar, a stool and a group of people who have nowhere else to be. The sitcom as a warm, wise, perfectly timed machine.',
      },
      {
        rank: 27,
        why: 'A sitcom about ethics that never lectures, never condescends and keeps finding new ways to break its own clever premise.',
      },
    ],
  },
  {
    id: 'laugh',
    name: 'Laugh track',
    line: 'Jokes, velocity, no respectable adults.',
    description:
      'You want a show that goes for the joke and lands it, then finds another one in the cut. The TV equivalent of a room where everyone talks over each other and it somehow works.',
    picks: [
      {
        rank: 5,
        why: 'The funniest show of the last forty years is also a family sitcom, a cultural encyclopedia and a weekly act of sabotage.',
      },
      {
        rank: 11,
        why: 'A show about nothing that changed the grammar of comedy: the observational digression, the parallel plot, the finale that refused to grow up.',
      },
      {
        rank: 31,
        why: 'Tina Fey\u2019s backstage farce is the fastest joke-per-minute show on television, with a sharp little satire of American work underneath.',
      },
    ],
  },
  {
    id: 'prestige',
    name: 'Prestige drama',
    line: 'Sharp suits, bad decisions, family money.',
    description:
      'You want the expensive rooms, the long silences and the argument that keeps going after the credits. Prestige television at its most controlled and most corrosive.',
    picks: [
      {
        rank: 1,
        why: 'The show that put a therapist\u2019s office at the centre of a mob epic, and made a monster\u2019s anxiety more gripping than his body count.',
      },
      {
        rank: 4,
        why: 'Matthew Weiner\u2019s ad agency is a museum of American self-invention, full of beautiful surfaces and terrible compromises.',
      },
      {
        rank: 8,
        why: 'A Shakespearean succession comedy where every insult is a weapon and every hug is a negotiation.',
      },
    ],
  },
  {
    id: 'tension',
    name: 'Tension',
    line: 'The walls are closing in. Good.',
    description:
      'You want the plan to go wrong, the clock to run down and the next episode to start before you have decided to watch it. Lean-forward television, with the volume just a little too high.',
    picks: [
      {
        rank: 3,
        why: 'A chemistry teacher\u2019s pride becomes a criminal economy. Vince Gilligan\u2019s tragedy is engineered like a machine, but its horror is always human.',
      },
      {
        rank: 21,
        why: 'A spy thriller about a marriage, and a marriage about a country. Keri Russell and Matthew Rhys make the Cold War feel like a family secret.',
      },
      {
        rank: 22,
        why: 'Shawn Ryan\u2019s corrupt-cop drama is a morality play with a battering ram. It helped make cable television a place where the hero could lose everything.',
      },
    ],
  },
  {
    id: 'strange',
    name: 'Something strange',
    line: 'Tilt the room. Open the wrong door.',
    description:
      'You want a show that makes the familiar feel off by a few degrees, where the mystery is not a puzzle to solve but a mood to live inside.',
    picks: [
      {
        rank: 6,
        why: 'David Lynch and Mark Frost turned a murder mystery into a dream of small-town America. It made television strange, and television has never fully recovered.',
      },
      {
        rank: 15,
        why: 'Chris Carter\u2019s paranormal procedural turned scepticism and belief into a marriage, then let the conspiracy metastasise.',
      },
      {
        rank: 42,
        why: 'A German time-travel puzzle that treats its own mechanics with rigour and its families with real sorrow. The knot is elaborate; the grief is simple.',
      },
    ],
  },
  {
    id: 'cry',
    name: 'A good cry',
    line: 'Earn it. Then let it land.',
    description:
      'You want the show that finds the lump in your throat and sits with it, without cheapening the hurt or rushing the healing. Bring tissues; leave changed.',
    picks: [
      {
        rank: 10,
        why: 'Phoebe Waller-Bridge\u2019s comedy is a series of confessions delivered straight to camera, and then it takes the camera away.',
      },
      {
        rank: 7,
        why: 'A grief drama disguised as a mystery box, Damon Lindelof\u2019s show refuses to explain the disappearance and earns something better.',
      },
      {
        rank: 18,
        why: 'Alan Ball\u2019s funeral-home drama turns every episode into a memento mori, then finds a strange, generous comedy in the family business of death.',
      },
    ],
  },
  {
    id: 'worlds',
    name: 'Another world',
    line: 'A map, a myth, a one-way ticket.',
    description:
      'You want scale and escape: a show with its own weather, its own rules and enough room to disappear into for a weekend or a decade.',
    picks: [
      {
        rank: 19,
        why: 'A fantasy epic that made power, cruelty and compromise into appointment television. Its scale was historic; its best scenes were two people in a room.',
      },
      {
        rank: 40,
        why: 'A children\u2019s epic with the scope of a myth and the discipline of a great serial. Its action is thrilling; its lessons are earned.',
      },
      {
        rank: 48,
        why: 'A children\u2019s adventure that became a national myth, constantly regenerating and finding new ways to make the universe feel bigger.',
      },
    ],
  },
  {
    id: 'slow',
    name: 'Slow burn',
    line: 'Take the long way. Stay a while.',
    description:
      'You want patience, texture and dialogue that rewards leaning in. A show that trusts you to notice the pattern before it explains the point.',
    picks: [
      {
        rank: 2,
        why: 'David Simon\u2019s Baltimore is a system-by-system autopsy: cops, docks, schools, newspapers. No show has done more with the novelistic patience of a long story.',
      },
      {
        rank: 20,
        why: 'A prequel that became a tragedy of its own, with Bob Odenkirk\u2019s Jimmy McGill walking toward the worst version of himself one small deal at a time.',
      },
      {
        rank: 16,
        why: 'David Milch\u2019s foul-mouthed frontier town is a study of language as power, community as improvisation and civilisation as a very bloody compromise.',
      },
    ],
  },
];

export const quizQuestions = [
  {
    prompt: 'The night is yours. What does the ideal watch look like?',
    answers: [
      {
        text: 'Something warm, familiar and easy to sink into.',
        primary: 'comfort',
        secondary: 'laugh',
      },
      {
        text: 'Something that makes the room feel a little smaller.',
        primary: 'tension',
        secondary: 'strange',
      },
      {
        text: 'Something with a map, a myth and a whole other world.',
        primary: 'worlds',
        secondary: 'slow',
      },
      {
        text: 'Something with sharp suits, family money and a slow-motion implosion.',
        primary: 'prestige',
        secondary: 'cry',
      },
    ],
  },
  {
    prompt: 'Pick a setting.',
    answers: [
      {
        text: 'A city with systems, corners and long memories.',
        primary: 'slow',
        secondary: 'tension',
      },
      {
        text: 'A small town where the polite smile never reaches the eyes.',
        primary: 'strange',
        secondary: 'cry',
      },
      {
        text: 'A workplace where everyone is a little too much.',
        primary: 'laugh',
        secondary: 'comfort',
      },
      {
        text: 'A kingdom, a galaxy or a place with its own weather.',
        primary: 'worlds',
        secondary: 'prestige',
      },
    ],
  },
  {
    prompt: 'Who are you spending the evening with?',
    answers: [
      {
        text: 'People who are fundamentally good to each other.',
        primary: 'comfort',
        secondary: 'laugh',
      },
      {
        text: 'A family with money, power and unfinished business.',
        primary: 'prestige',
        secondary: 'slow',
      },
      {
        text: 'Someone trying very hard to stay a person.',
        primary: 'cry',
        secondary: 'strange',
      },
      {
        text: 'Someone with a plan, a secret and a whole world against them.',
        primary: 'tension',
        secondary: 'worlds',
      },
    ],
  },
  {
    prompt: 'How much chaos do you want?',
    answers: [
      {
        text: 'Maximum. Throw a party and let the wheels come off.',
        primary: 'laugh',
        secondary: 'tension',
      },
      {
        text: 'A little. Just enough to make the hug land.',
        primary: 'comfort',
        secondary: 'worlds',
      },
      {
        text: 'The specific kind that makes you ask what reality is.',
        primary: 'strange',
        secondary: 'cry',
      },
      {
        text: 'Almost none. Let the pressure build in the quiet.',
        primary: 'slow',
        secondary: 'prestige',
      },
    ],
  },
  {
    prompt: 'What should a great show leave you with?',
    answers: [
      {
        text: 'A lump in the throat and better words for grief.',
        primary: 'cry',
        secondary: 'comfort',
      },
      {
        text: 'The urge to start again from episode one.',
        primary: 'worlds',
        secondary: 'laugh',
      },
      {
        text: 'A pulse you can hear in your ears.',
        primary: 'tension',
        secondary: 'strange',
      },
      {
        text: 'An argument you will still be having next week.',
        primary: 'prestige',
        secondary: 'slow',
      },
    ],
  },
  {
    prompt: 'Last question. What are you actually saying yes to tonight?',
    answers: [
      {
        text: 'The long way round.',
        primary: 'slow',
        secondary: 'comfort',
      },
      {
        text: 'The door marked do not open.',
        primary: 'strange',
        secondary: 'worlds',
      },
      {
        text: 'The feeling I have been avoiding.',
        primary: 'cry',
        secondary: 'prestige',
      },
      {
        text: 'A room full of jokes, a little chaos and no responsible adults.',
        primary: 'laugh',
        secondary: 'tension',
      },
    ],
  },
];
