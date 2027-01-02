/// One step of setting Tailscode up, with the line to run where it is one.
export interface Step {
  name: string;
  line?: string;
  says: string;
}

/// What the computer with the agents on it runs, once.
export const installLine = 'curl -fsSL https://midgarcorp.cc/ts.sh | bash';

/// The step between the computer and the phone, the same whichever agent the computer runs.
export const joinStep: Step = {
  name: 'Join the two with Tailscale',
  says: 'Sign in to it on the computer and on the phone. It is free for personal use and links them directly.',
};
