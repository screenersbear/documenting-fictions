// data/sample-shoot.js: the sample shoot's records (Noor through all four
// notebooks), every date counted from the day it's opened.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let S;
beforeEach(async () => {
  vi.resetModules();
  delete window.DFSample;
  await import('../../../shared/data/sample-walk.js');
  await import('../../../data/sample-shoot.js');
  S = window.DFSample;
});
const at = (y, m, d, h) => new Date(y, m, d, h).getTime();
const iso = (y, m, d, h) => new Date(y, m, d, h).toISOString();
const parsed = (b) => ({ ...b, local: { dailies_state_v1: JSON.parse(b.local.dailies_state_v1) } });

describe('dayFrom', () => {
  it('counts days from today, as the notebooks keep days', () => {
    expect(S.dayFrom(new Date(2026, 11, 11, 15), 0)).toBe('2026-12-11');
    expect(S.dayFrom(new Date(2026, 11, 11), -12)).toBe('2026-11-29');
  });
  it('goes across a month and a year', () => {
    expect(S.dayFrom(new Date(2026, 11, 31), 1)).toBe('2027-01-01');
    expect(S.dayFrom(new Date(2027, 0, 1), -1)).toBe('2026-12-31');
    expect(S.dayFrom(new Date(2028, 2, 1), -1)).toBe('2028-02-29');
  });
  it('keeps the day just before midnight', () => {
    expect(S.dayFrom(new Date(2026, 4, 9, 23, 59), 0)).toBe('2026-05-09');
  });
});

describe('build', () => {
  it('makes every record, word for word, for 11 Dec', () => {
    expect(parsed(S.build(new Date(2026, 11, 11), { board: ['b1'], finals: ['f1', 'f2'] }))).toEqual(EXPECTED);
  });
  it('reads as current on any day: the shoot 12 days ago, her next move today', () => {
    const b = parsed(S.build(new Date(2027, 2, 3, 9)));
    const shoot = b.local.dailies_state_v1.shoots[0];
    expect(shoot.date).toBe('2027-02-19');
    expect(b.rounds.people[0].next).toEqual({ kind: 'photos', due: '2027-03-03', step: 0, shoot: "Noor's portraits" });
    expect(b.rounds.moves.map((m) => m.day)).toEqual(['2027-02-02', '2027-02-05', '2027-02-08', '2027-02-21']);
  });
  it('has no photos, and no finals to count, without pictures', () => {
    const b = S.build(new Date(2026, 11, 11));
    expect(b.eye).toEqual({});
    expect(b.links[1].count).toBe(0);
  });
  it("keeps the board and the finals under The Eye's keys", () => {
    const b = S.build(new Date(2026, 11, 11), { board: [], finals: ['f'] });
    expect(Object.keys(b.eye)).toEqual(['sample-shoot-noor__final']);
    expect(b.links[1].count).toBe(1);
    expect(Object.keys(S.build(new Date(2026, 11, 11), { board: ['b'] }).eye)).toEqual(['sample-shoot-noor']);
  });
  it('is the same person everywhere: Rounds, the hand-offs and The Eye', () => {
    const b = parsed(S.build(new Date(2026, 11, 11), { finals: ['f'] }));
    const p = b.rounds.people[0];
    const shoot = b.local.dailies_state_v1.shoots[0];
    expect(p.shoots).toEqual([shoot.id]);
    expect(shoot.talents.map((t) => t.name)).toEqual([p.name]);
    expect(b.links[0]).toMatchObject({ fromId: p.id, name: p.name, type: 'new-client', toId: '' });
    expect(b.links[1]).toMatchObject({ fromId: shoot.id, title: shoot.title, type: 'finals', toId: '', credits: { talent: [{ name: p.name, handle: '' }], team: [] } });
    expect(b.rounds.moves.every((m) => m.personId === p.id)).toBe(true);
  });
});

const EXPECTED = {
  local: {
    dailies_state_v1: {
      shoots: [
        {
          id: "sample-shoot-noor",
          title: "Noor's portraits",
          category: "headshot",
          whose: "commissioned",
          status: "delivered",
          date: "2026-11-29",
          startTime: "10:00",
          endTime: "12:00",
          crewCallTime: "",
          talentCallTime: "09:30",
          deadline: "",
          location: {
            name: "The studio",
            address: ""
          },
          talents: [
            {
              id: "sample-talent-noor",
              name: "Noor Haddad",
              socialHandles: [],
              photo: "",
              bookedMe: true
            }
          ],
          teamMembers: [],
          teamRequired: "no",
          teamFinalized: false,
          references: [],
          frameworkTags: [],
          premise: "Portraits for her first solo show: the artist in her own colours.",
          character: "",
          shootGoals: "A portrait for the show poster, and a few for her website.",
          elevatorPitch: "",
          deliverables: "",
          aspectRatios: [],
          deliverableDestinations: "",
          worldNotes: "",
          moodboardComplete: true,
          shotList: [
            {
              text: "Straight on, chest up, a soft smile",
              starred: true,
              checked: true
            },
            {
              text: "Straight on, no smile",
              starred: true,
              checked: true
            },
            {
              text: "Three quarter turn, looking to camera",
              starred: true,
              checked: true
            },
            {
              text: "Laughing, between takes",
              checked: true
            },
            {
              text: "With one of her paintings behind her",
              checked: true
            },
            {
              text: "Hands, with paint on them",
              checked: false
            }
          ],
          lightingSetups: [],
          shootingNotes: "Before the day\n- Asked what the portraits are for: the show poster and her website.\n- Sent what to wear: two tops in solid colours.\n- Picked a warm grey background.",
          talentDirections: "",
          teamDirections: "",
          locationDirections: "",
          whatWentRight: "She relaxed once we talked about her paintings. The laughing frames between takes are the best of the day.",
          couldBeBetter: "I ran out of time for the hands shot.",
          lessonsLearned: "Start with a few minutes of talk about their work before the first frame.",
          capturedAt: iso(2026, 10, 29, 13),
          proofsSentAt: iso(2026, 11, 2, 10),
          deliveredAt: iso(2026, 11, 8, 10),
          archived: false
        }
      ],
      projects: [],
      journalEntries: []
    }
  },
  eye: {
    "sample-shoot-noor": [
      {
        src: "b1",
        caption: ""
      }
    ],
    "sample-shoot-noor__final": [
      {
        src: "f1",
        caption: ""
      },
      {
        src: "f2",
        caption: ""
      }
    ]
  },
  rounds: {
    people: [
      {
        id: "sample-noor",
        name: "Noor Haddad",
        group: "client",
        groups: [
          "new",
          "client"
        ],
        groupPicked: true,
        instagram: "",
        tiktok: "",
        website: "",
        email: "",
        where: "a gallery opening",
        note: "Made up for the sample shoot. Clear the sample in the shelf's Options.",
        lists: {
          email: false,
          mail: false
        },
        address: "",
        shoots: [
          "sample-shoot-noor"
        ],
        lastShot: "2026-11-29",
        lastMove: "2026-12-01",
        photoKey: "",
        source: "added",
        letGo: false,
        added: "2026-11-11",
        pitched: "2026-11-15",
        pitch: {
          answer: "yes",
          on: "2026-11-17",
          before: {
            group: "new",
            groups: [
              "new"
            ],
            groupPicked: false,
            next: null
          }
        },
        next: {
          kind: "photos",
          due: "2026-12-11",
          step: 0,
          shoot: "Noor's portraits"
        }
      }
    ],
    moves: [
      {
        id: "sample-move-hello",
        at: at(2026, 10, 12, 18),
        personId: "sample-noor",
        kind: "hello",
        day: "2026-11-12",
        due: "2026-11-12",
        step: 0,
        said: "Great meeting you at the opening! I loved your pieces."
      },
      {
        id: "sample-move-pitch",
        at: at(2026, 10, 15, 18),
        personId: "sample-noor",
        kind: "pitch",
        day: "2026-11-15",
        due: "2026-11-15",
        step: 0,
        said: "I'd love to make some portraits with you for your show. Could I send a few ideas?"
      },
      {
        id: "sample-move-yes",
        at: at(2026, 10, 18, 18),
        personId: "sample-noor",
        kind: "yes",
        day: "2026-11-18",
        due: "2026-11-18",
        step: 0,
        said: "Thank you for the yes! I can't wait. I'll send a few ideas for the shoot soon."
      },
      {
        id: "sample-move-thanks",
        at: at(2026, 11, 1, 18),
        personId: "sample-noor",
        kind: "thanks",
        day: "2026-12-01",
        due: "2026-12-01",
        step: 0,
        said: "Thank you for Saturday, Noor! It was so good working with you.",
        shoot: "Noor's portraits"
      }
    ],
    settings: [
      {
        key: "eyeSeen",
        value: [
          "sample-shoot-noor"
        ]
      },
      {
        key: "deliveredSeen",
        value: [
          "sample-shoot-noor"
        ]
      },
      {
        key: "yearSeen",
        value: [
          "sample-shoot-noor"
        ]
      }
    ]
  },
  links: [
    {
      id: "sample-link-yes",
      fromApp: "rounds",
      fromId: "sample-noor",
      toApp: "ref",
      toId: "",
      type: "new-client",
      name: "Noor Haddad",
      handle: "",
      pitched: "2026-11-15",
      createdAt: iso(2026, 10, 17, 18),
      updatedAt: iso(2026, 10, 17, 18)
    },
    {
      id: "sample-link-finals",
      fromApp: "the-eye",
      fromId: "sample-shoot-noor",
      toApp: "contact-sheet",
      toId: "",
      type: "finals",
      title: "Noor's portraits",
      count: 2,
      credits: {
        talent: [
          {
            name: "Noor Haddad",
            handle: ""
          }
        ],
        team: []
      },
      caption: "Noor's portraits with Noor Haddad.",
      deliveredAt: iso(2026, 11, 8, 10),
      createdAt: iso(2026, 11, 8, 10),
      updatedAt: iso(2026, 11, 8, 10)
    }
  ]
};
