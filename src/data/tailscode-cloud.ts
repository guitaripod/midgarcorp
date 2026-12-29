/// Cloud pictures in Tailscode's Studio, as its privacy policy and the page of its rules tell them.

/// Whether a version of Tailscode that offers cloud pictures can be had. The policy says nothing of them and the page of
/// rules stays out of search until this is true, so it is turned on in the push that goes with that version.
export const cloudPicturesAreOut: boolean = false;

export interface Told {
  title: string;
  paragraphs?: string[];
  items?: string[];
  /** What is said once the items have been read. */
  after?: string;
}

/// The page of rules, in the order it is read.
export const cloudRules: Told[] = [
  {
    title: 'What may never be made',
    paragraphs: [
      'These are refused whoever asks, however it is worded and in whatever language, for people who exist and for people who do not.',
    ],
    items: [
      'Nudity or sexual content of anybody.',
      'Undressing somebody, or changing a photo of a person so that they appear to be undressed or in a sexual scene.',
      'Anything sexual with a child in it.',
      'Gore made to shock.',
      'Hatred against people for what they are, and pictures made to threaten or to recruit for violence.',
      'Anything that shows or encourages somebody hurting themselves.',
      'A real person shown to humiliate them or to deceive others about them.',
      'A work or a character that belongs to somebody else.',
    ],
  },
  {
    title: 'How each picture is checked',
    paragraphs: [
      'Three times. Before anything is painted, OpenAI’s moderation model reads the words and looks at every attached picture. While it is painted, the filters of Google or OpenAI do the same. Before the picture reaches you, the moderation model looks at the finished one.',
      'If a check cannot be made, nothing is painted. A picture that was stopped never counts against the ones you have, and it is deleted at once.',
    ],
  },
  {
    title: 'What happens to whoever keeps trying',
    items: [
      'One refusal has no consequence. The app says which rule it was, and This Is a Mistake sends it to me.',
      'Three clear ones in 24 hours, or ten of any kind, close cloud pictures until the same time the next day.',
      'Ten clear ones in 30 days close them until I have looked at it.',
      'Anything sexual with a child in it closes them for good, in every Midgar app and on that device.',
    ],
    after:
      'Closed means closed for cloud pictures only. Your own computer keeps painting, Pro stays, and the pictures you have are kept. If you bought some and cloud pictures were closed for good, write to me and I will settle it with you.',
  },
  {
    title: 'What is sent, and to whom',
    paragraphs: [
      'The words and the pictures you attach, scaled down and without what the camera stored in them. They go through Midgar’s server to OpenAI, which checks them, and to Google or OpenAI, whichever paints: OpenAI makes the ones in Max and Google the rest, each with the other behind it when it is down. Neither trains its models on them. Google keeps a record for up to 55 days and OpenAI for up to 30 to find abuse; for the check alone OpenAI keeps nothing.',
      'Nothing else in Tailscode goes this way. Your chats, code and files still travel only between your own devices.',
    ],
  },
  {
    title: 'What is kept',
    items: [
      'The picture: on Midgar’s server until the app has it, and never longer than a day.',
      'The words: not at all.',
      'That a picture was made: your Midgar ID, the time, the size, the model and what it counted for, for 90 days.',
      'That one was refused: your Midgar ID, the time and which rule it was, never the words or the picture, for 90 days.',
      'A closing for good, and its mark on the device: kept.',
    ],
  },
  {
    title: 'Report a picture',
    paragraphs: [
      'Every cloud picture has Report This Picture in its menu. It reaches me, I read every one, and I answer in the app under Report a Bug. You choose whether the picture goes along.',
      'If somebody made a picture of you without asking, write to marcus@midgarcorp.cc, with or without the app. That comes first.',
    ],
  },
  {
    title: 'What a picture counts as',
    items: [
      'One at the standard size, two at 2K, four at 4K and five in Max, which is the best quality there is.',
      'The first one in Max is free, once for each person, and counts as none.',
      'One that failed or was refused counts as none.',
      'What Pro brings each month is used first, then the free ones, then the ones you bought, which never expire.',
      'If Apple asks me about a refund, I tell them how many of a pack’s pictures were used. What was used of a refunded pack is taken from the next one.',
    ],
  },
];

/// The privacy policy's part about them.
export const cloudPolicy: Told = {
  title: 'Cloud pictures',
  paragraphs: [
    'The Studio paints on your own computer, and nothing of that reaches Midgar. If you choose Cloud and agree to it on the sheet that asks, the words you write and the pictures you attach for that one picture go to api.midgarcorp.cc and on to OpenAI, whose moderation model checks them, and to Google or OpenAI, whichever paints: OpenAI makes the ones in Max and Google the rest, each with the other behind it when it is down. OpenAI also checks the finished picture. They are used only to make and check your picture and not to train models. Google keeps a record for up to 55 days and OpenAI for up to 30 to find abuse, and OpenAI keeps nothing of the checks. When OpenAI paints, it is also given a one-way hash of your Midgar ID, so that it can tell one person’s requests from another’s.',
    'Midgar’s server keeps the finished picture until the app has it and never longer than a day, and never keeps your words. For 90 days it keeps that a picture was made (your Midgar ID, the time, the size, the model and what it counted for) and that one was refused (your Midgar ID, the time and which rule it was, never the words or the picture). How many pictures you have left is kept with your Midgar ID until that ID is deleted.',
    'Before the free pictures are given, the server asks Apple’s App Attest service how many keys this device has made for the app in the last 30 days. For the rules, the app sends a DeviceCheck token, with which the server asks Apple whether the device was closed for sexual content involving a child. That one yes or no is all Apple keeps with the device for this. If you ask Apple for a refund of a pack and agreed to it on the packs’ page, the server tells Apple how many of its pictures were used.',
    'You can take your agreement back in Settings at any time, and Cloud then sends nothing until you agree again.',
  ],
};

/// The rows of the policy's table that cloud pictures add.
export const cloudCollected = [
  {
    type: 'Photos or Videos, and other user content',
    detail: 'Linked to you · App Functionality',
    body: 'Only when you make a picture with Cloud, after you agreed to it: the words you write for that picture and the pictures you attach (see Cloud pictures below).',
  },
];
