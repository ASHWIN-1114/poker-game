// The table's sense of humour: short lines for quiet moments (home, loading, waiting, empty chat).
const LINES = {
  home: ["Bad beats build character.", "Bluff now, apologise later.", "Friends in, friendships optional.", "Your chips. Their problem.", "Fold early, gloat often."],
  loading: ["Shuffling up…", "Stacking the chips…", "Brushing the felt…", "Practising poker faces…"],
  waiting: ["The dealer is stretching their fingers.", "Plenty of time to practise your poker face.", "The chips are getting nervous."],
  chat: ["Trash talk goes here.", "Say something you'll regret at the river.", "Quiet table. Suspicious."],
};

/** One line for this visit; pick it once (useState) so it doesn't change on every render. */
export const banter = (kind: keyof typeof LINES) => LINES[kind][Math.floor(Math.random() * LINES[kind].length)];
