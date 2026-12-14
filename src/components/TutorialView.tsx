import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import {
  applyMove,
  applyMoves,
  createSolvedState,
  getMoveDescription,
  invertMoves,
} from '../engine/cubeState';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { Cube3DViewer } from './Cube3DViewer';
import { CubeSize } from '../types/cube';

const NOTATION_LIST = ['R', "R'", 'R2', 'U', "U'", 'F', "F'", 'L', "L'", 'D', "D'", 'B', 'Rw', '2R'];

interface TutorialStep {
  heading: string;
  badge?: string;
  body: string;
  tip?: string;
  demo: string[];
  /** If true, start the 3D cube from invertMoves(demo) so the animation finishes solved/aligned! */
  startFromInverse?: boolean;
}

interface SizeGuide {
  titleEn: string;
  titleBn: string;
  stepsEn: TutorialStep[];
  stepsBn: TutorialStep[];
  extraEn: { title: string; body: string }[];
  extraBn: { title: string; body: string }[];
}

const SIZE_GUIDES: Record<CubeSize, SizeGuide> = {
  2: {
    titleEn: '2×2 Pocket Cube — Complete Beginner Method',
    titleBn: '২×২ পকেট কিউব — ধাপে ধাপে সম্পূর্ণ গাইড',
    stepsEn: [
      {
        heading: '1. Any One Side (White Face) + 1st Layer',
        badge: 'Step 1',
        body: 'Pick one White corner as your anchor on the bottom. Insert the remaining 3 White corners so both White and the side colors around the bottom ring match using R U R\' U\'.',
        tip: 'Keep the matching White side on the bottom (D) once done.',
        demo: ['R', 'U', "R'", "U'"],
        startFromInverse: true,
      },
      {
        heading: '2. Orient Top Face (Yellow Side)',
        badge: 'Step 2',
        body: 'Hold White on bottom and make the entire top face Yellow using Sune: R U R\' U R U2 R\'. Repeat from different U angles if needed.',
        demo: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"],
        startFromInverse: true,
      },
      {
        heading: '3. Swap Corners (Kona-koni / PBL)',
        badge: 'Step 3',
        body: 'If two corners need swapping diagonally or adjacently, use Niklas (U R U\' L\' U R\' U\' L) or T-Perm to place all 4 top corners in their right spots, then align U.',
        demo: ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'],
        startFromInverse: true,
      },
    ],
    stepsBn: [
      {
        heading: '১. যেকোনো ১টি দিক (সাদা) ও ১ম স্তর মেলানো',
        badge: 'ধাপ ১',
        body: 'যেকোনো ১টি সাদা কর্নার নিচে (Bottom) ধরে বাকি ৩টি সাদা কর্নার R U R\' U\' ব্যবহার করে বসান যেন সাদার সাথে সাথে পাশের রঙগুলোও মিলে যায়।',
        tip: 'সব সময় পাশের জোড়া রঙ মিলিয়ে কর্নার বসাবেন।',
        demo: ['R', 'U', "R'", "U'"],
        startFromInverse: true,
      },
      {
        heading: '২. উপরের দিকের (হলুদ) রঙ মেলানো',
        badge: 'ধাপ ২',
        body: 'সাদা নিচে রেখে উপরের সব ঘরে হলুদ আনতে Sune সূত্র (R U R\' U R U2 R\') ব্যবহার করুন।',
        demo: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"],
        startFromInverse: true,
      },
      {
        heading: '৩. কোনাকুনি কর্নার ঠিক করে সমাধান (PBL)',
        badge: 'ধাপ ৩',
        body: 'উপরের কর্নারগুলো জায়গামতো না থাকলে Niklas (U R U\' L\' U R\' U\' L) দিয়ে কর্নারগুলো কোনাকুনি/পাশাপাশি অদলবদল করে U ঘুরিয়ে মিলিয়ে নিন।',
        demo: ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'],
        startFromInverse: true,
      },
    ],
    extraEn: [
      { title: 'Ortega Method (Faster 2×2)', body: 'Build any 1 side (even if side colors do not match), orient the opposite side, then solve both layers together with 1 PBL algorithm.' },
    ],
    extraBn: [
      { title: 'অরতেগা পদ্ধতি (আরও দ্রুত ২×২)', body: 'পাশের রঙ না মিলিয়েই যেকোনো ১টি দিক মিলিয়ে, বিপরীত দিক হলুদ করে ১টি সূত্র (PBL) দিয়ে পুরো ২×২ দ্রুত সমাধান করা যায়।' },
    ],
  },
  3: {
    titleEn: '3×3 Standard Rubik\'s Cube — Full 7-Step Beginner Guide',
    titleBn: '৩×৩ রুবিক্স কিউব — ধাপে ধাপে সম্পূর্ণ ৭ ধাপের নিয়ম',
    stepsEn: [
      {
        heading: '1. Any One Side Cross (White Plus +)',
        badge: 'Step 1 · 1 Side',
        body: 'Choose one starting color (usually White) and build a "+" (Plus) around the White center so every edge\'s side color also matches its side center (Green, Red, Blue, Orange).',
        tip: 'Centers never move on a 3×3! Always match each edge to its side center.',
        demo: ['F2', 'R', 'U', "R'", 'F2'],
        startFromInverse: true,
      },
      {
        heading: '2. Complete the 1st Layer (First Side + Corners)',
        badge: 'Step 2 · 1st Layer',
        body: 'Put the White Plus on bottom (D). Find a White corner in the top (U) layer above its matching centers, then repeat the Right Trigger (R U R\' U\') 1, 3, or 5 times until the entire 1st layer is solved.',
        tip: 'When done, you will see upside-down "T" shapes on all 4 side faces!',
        demo: ['R', 'U', "R'", "U'"],
        startFromInverse: true,
      },
      {
        heading: '3. Solve the 2nd Layer (Middle Edges)',
        badge: 'Step 3 · 2nd Layer',
        body: 'Find an edge on Top (U) without Yellow. Align its front color to its center. To move it RIGHT: U R U\' R\' U\' F\' U F. To move it LEFT: U\' L\' U L U F U\' F\'.',
        tip: 'If an edge is stuck backwards in the middle layer, insert any Yellow edge there to pop it out to the top.',
        demo: ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'],
        startFromInverse: true,
      },
      {
        heading: '4. Make the Top Plus (+) (Yellow Cross)',
        badge: 'Step 4 · Plus (+)',
        body: 'On the top face (Yellow), you will see a Dot, an "L" shape (hold at 9 & 12 o\'clock), or a Line (hold horizontally). Apply F R U R\' U\' F\' until a Yellow Plus (+) forms!',
        tip: 'Dot → apply once → L-shape → apply once → Line → apply once → Plus (+).',
        demo: ['F', 'R', 'U', "R'", "U'", "F'"],
        startFromInverse: true,
      },
      {
        heading: '5. Align the Plus Edges with Side Centers',
        badge: 'Step 5 · Plus Sides',
        body: 'Turn U to match at least 2 top Plus edges with their side centers. Hold matching edges at Back & Right (or front/back if opposite) and apply Sune: R U R\' U R U2 R\'.',
        demo: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"],
        startFromInverse: true,
      },
      {
        heading: '6. Position Corners (Kona-koni / Corner Cycles)',
        badge: 'Step 6 · Kona-koni',
        body: 'Check which top corner has the right 3 colors for its spot (even if twisted). Hold one correct corner at Front-Right (UFR) and apply Niklas: U R U\' L\' U R\' U\' L until all 4 corners are in the right spots.',
        tip: 'If 0 corners match at first, run Niklas once from anywhere and 1 corner will match.',
        demo: ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'],
        startFromInverse: true,
      },
      {
        heading: '7. Twist Corners & Finish Solve (R\' D\' R D)',
        badge: 'Step 7 · Final Twist',
        body: 'Keep the same Front face! Bring an unoriented Yellow corner to Front-Right (UFR) using U turns, repeat R\' D\' R D (2 or 4 times) until Yellow faces Up, then turn ONLY U to bring the next corner. Finally align U!',
        tip: 'Do NOT rotate the whole cube between corners — only turn U to bring the next corner to UFR!',
        demo: ["R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D'],
        startFromInverse: true,
      },
    ],
    stepsBn: [
      {
        heading: '১. যেকোনো ১টি দিক ও প্লাস (`+`) বানানো (1st Side Cross)',
        badge: 'ধাপ ১ · ১ দিক',
        body: 'প্রথমে যেকোনো একটি রঙ (যেমন সাদা) বেছে নিয়ে সেটির মাঝের সেন্টারকে কেন্দ্র করে একটি সাদা "+" (প্লাস) বানান। খেয়াল রাখবেন যেন প্লাসের প্রতিটি বাহুর পাশের রঙ পাশের সেন্টারের রঙের সাথেও মিলে যায়।',
        tip: '৩×৩ কিউবে মাঝের সেন্টার কখনো নড়ে না, তাই সেন্টার দেখে এজ বসাবেন।',
        demo: ['F2', 'R', 'U', "R'", 'F2'],
        startFromInverse: true,
      },
      {
        heading: '২. ১ম স্তর (1st Layer) সম্পূর্ণ করা',
        badge: 'ধাপ ২ · ১ম স্তর',
        body: 'সাদা প্লাসটি নিচে (D) রাখুন। উপরের স্তরে সাদা রঙযুক্ত কর্নার খুঁজে তার দুই পাশের সেন্টারের মাঝখানে আনুন। তারপর ডান দিকের সূত্র R U R\' U\' (অথবা বামে থাকলে L\' U\' L U) ১, ৩ বা ৫ বার দিন — সাদা তল ও পুরো ১ম স্তর মিলে যাবে।',
        tip: '১ম স্তর মিললে চারপাশে উল্টো "T" আকৃতি দেখতে পাবেন!',
        demo: ['R', 'U', "R'", "U'"],
        startFromInverse: true,
      },
      {
        heading: '৩. ২য় স্তর (2nd Layer) মেলানো',
        badge: 'ধাপ ৩ · ২য় স্তর',
        body: 'উপরের স্তরে হলুদ ছাড়া একটি এজ খুঁজে তার সামনের রঙ সেন্টারের সাথে মিলান। এজটি ডানে নামাতে: U R U\' R\' U\' F\' U F। বামে নামাতে: U\' L\' U L U F U\' F\' ব্যবহার করুন।',
        tip: 'কোনো এজ ২য় স্তরে ভুল জায়গায় বা উল্টে আটকে থাকলে উপরের সূত্র দিয়ে সেখানে অন্য একটি হলুদ এজ ঢুকিয়ে ওই এজটি ওপরে তুলে আনুন।',
        demo: ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'],
        startFromInverse: true,
      },
      {
        heading: '৪. উপরের দিকে প্লাস (`+`) বানানো',
        badge: 'ধাপ ৪ · প্লাস (+)',
        body: '২য় স্তর শেষ হলে উপরের (হলুদ) দিকে Dot (বিন্দু), L-আকৃতি (ঘড়ির ৯টা ও ১২টার মতো ধরে রাখুন), অথবা আড়াআড়ি লাইন থাকবে। F R U R\' U\' F\' সূত্রটি ১ থেকে ৩ বার প্রয়োগ করলেই উপরে হলুদ প্লাস (`+`) তৈরি হবে!',
        tip: 'বিন্দু → ১ বার দিলে L-শেপ → আরেকবার দিলে লাইন → আরেকবার দিলে প্লাস (`+`)!',
        demo: ['F', 'R', 'U', "R'", "U'", "F'"],
        startFromInverse: true,
      },
      {
        heading: '৫. প্লাসের চারপাশের রঙ মেলানো',
        badge: 'ধাপ ৫ · প্লাস এজ',
        body: 'উপরের লেয়ার ঘুরিয়ে দেখুন কয়টি প্লাস এজ পাশের সেন্টারের সাথে মিলে। ২টি পাশাপাশি এজ মিললে সেগুলো পেছনে ও ডানে রেখে Sune সূত্র দিন: R U R\' U R U2 R\'। বিপরীত ২টি মিললে সূত্রটি একবার দিয়ে পাশাপাশি নিয়ে আসুন।',
        demo: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"],
        startFromInverse: true,
      },
      {
        heading: '৬. কোনাকুনি কর্নার জায়গামতো বসানো (Corner Position)',
        badge: 'ধাপ ৬ · কোনাকুনি',
        body: 'এবার দেখুন কোন কর্নারের ৩টি রঙ তার কোণার ৩টি সেন্টারের সাথে মিলে (ঘোরানো থাকলেও সমস্যা নেই)। সঠিক কর্নারটি সামনের ডানে (UFR) রেখে Niklas সূত্র দিন: U R U\' L\' U R\' U\' L। সব কর্নার নিজ কোণায় বসবে।',
        tip: 'একটাও না মিললে যেকোনো দিক থেকে সূত্রটি ১ বার দিলে অন্তত ১টি কর্নার জায়গায় চলে আসবে।',
        demo: ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'],
        startFromInverse: true,
      },
      {
        heading: '৭. কর্নার ঘুরিয়ে পুরো কিউব সমাধান (R\' D\' R D)',
        badge: 'ধাপ ৭ · চূড়ান্ত সমাধান',
        body: 'সামনের দিক স্থির রাখুন! যে কর্নারটির হলুদ ওপরে ওঠেনি সেটিকে U ঘুরিয়ে সামনের ডানে (UFR) আনুন। তারপর R\' D\' R D সূত্রটি ২ বা ৪ বার দিন যতক্ষণ না হলুদ ওপরে ওঠে। এরপর শুধু U ঘুরিয়ে পরের অমিল কর্নারটি একই জায়গায় এনে আবার R\' D\' R D দিন!',
        tip: 'সতর্কতা: মাঝে পুরো কিউব ঘোরাবেন না এবং R\' D\' R D-এর শেষ D চালটি অবশ্যই দেবেন!',
        demo: ["R'", "D'", 'R', 'D', "R'", "D'", 'R', 'D'],
        startFromInverse: true,
      },
    ],
    extraEn: [
      { title: 'Left-Hand 2nd Layer Rule', body: 'Mirror of Right insertion: U\' L\' U L U F U\' F\' drops UF edge into the Front-Left (FL) slot.' },
      { title: 'Faster Last Layer (2-Look OLL & PLL)', body: 'Instead of twisting corners one by one with R\' D\' R D, learn 7 OLL cases + T-Perm / U-Perm to solve in under 25 seconds.' },
      { title: 'F2L (First Two Layers Together)', body: 'Pair each 1st-layer corner with its 2nd-layer edge before inserting them together in one fluid motion.' },
    ],
    extraBn: [
      { title: 'বাম হাতের ২য় স্তরের সূত্র (Left Rule)', body: 'এজ বামে নামানোর জন্য: U\' L\' U L U F U\' F\' ব্যবহার করুন (ডানের সূত্রের ঠিক উল্টো)।' },
      { title: 'দ্রুত সমাধানের নিয়ম (2-Look OLL / PLL)', body: 'শেষে R\' D\' R D-এর বদলে T-Perm ও U-Perm শিখলে আরও দ্রুত এবং কম চালে শেষ স্তর মেলাতে পারবেন।' },
      { title: 'F2L (১ম ও ২য় স্তর একসাথে)', body: 'কর্নার ও মাঝের এজ আলাদাভাবে না বসিয়ে একসাথে জোড়া বানিয়ে ঢোকালে স্পিডকিউবিংয়ে সময় অর্ধেক কমে যায়।' },
    ],
  },
  4: {
    titleEn: "4×4 Rubik's Revenge — Reduction Method",
    titleBn: '৪×৪ রুবিক্স রিভেঞ্জ — সম্পূর্ণ নিয়ম (রিডাকশন)',
    stepsEn: [
      {
        heading: '1. Build All 6 Centers (2×2 Blocks)',
        badge: 'Step 1 · Centers',
        body: '4×4 has NO fixed centers! Build White first, Yellow opposite it, then Green, Red, Blue, Orange in clockwise BOY order.',
        demo: ['2R', 'U', "2R'"],
        startFromInverse: true,
      },
      {
        heading: '2. Pair All 12 Edges (Slice-Flip-Slice)',
        badge: 'Step 2 · Edges',
        body: 'Pair matching edge wings along the equator using 2U\', swap with an unpaired edge in U (R U R\'), and restore 2U.',
        demo: ["2U'", 'R', 'U', "R'", '2U'],
        startFromInverse: true,
      },
      {
        heading: '3. Solve 1st Layer, 2nd Layer, Plus & Corners (3×3 Stage)',
        badge: 'Step 3 · 3×3',
        body: 'Once centers & edges are paired, solve using only outer turns (U, R, F, D, L, B) just like the 7-step 3×3 method!',
        demo: ['R', 'U', "R'", "U'"],
        startFromInverse: true,
      },
      {
        heading: '4. OLL & PLL Parity Rules (4×4 Special Cases)',
        badge: 'Step 4 · Parity',
        body: 'If 1 single edge appears flipped on the top Plus (OLL Parity) or 2 edges are swapped (PLL Parity: 2R2 U2 2R2 Uw2 2R2 2U2), apply the 4×4 parity algorithm.',
        demo: ['2R2', 'U2', '2R2', 'Uw2', '2R2', '2U2'],
        startFromInverse: true,
      },
    ],
    stepsBn: [
      {
        heading: '১. ৬টি সেন্টার তৈরি (২×২ ব্লক)',
        badge: 'ধাপ ১ · সেন্টার',
        body: '৪×৪-এ ফিক্সড সেন্টার নেই। প্রথমে সাদা ও তার বিপরীতে হলুদ, তারপর সবুজ-লাল-নীল-কমলা সঠিক ক্রমে বানান।',
        demo: ['2R', 'U', "2R'"],
        startFromInverse: true,
      },
      {
        heading: '২. ১২টি এজ পেয়ার করা (মাঝের জোড়া)',
        badge: 'ধাপ ২ · এজ',
        body: 'ভেতরের স্লাইস (2U\') দিয়ে দুটি একই রঙের উইং এজ পাশাপাশি এনে R U R\' দিয়ে উপরের অমিল এজের সাথে বদলে স্লাইস ফিরিয়ে আনুন।',
        demo: ["2U'", 'R', 'U', "R'", '2U'],
        startFromInverse: true,
      },
      {
        heading: '৩. ৩×৩ নিয়মে ১ম, ২য় স্তর, প্লাস ও কোনাকুনি মেলানো',
        badge: 'ধাপ ৩ · ৩×৩',
        body: 'সেন্টার ও এজ পেয়ার হলে শুধু বাইরের তল ঘুরিয়ে ৩×৩-এর মতোই পুরো কিউব সমাধান করুন।',
        demo: ['R', 'U', "R'", "U'"],
        startFromInverse: true,
      },
      {
        heading: '৪. ৪×৪-এর বিশেষ প্যারিটি নিয়ম (OLL ও PLL Parity)',
        badge: 'ধাপ ৪ · প্যারিটি',
        body: 'উপরের প্লাসে ৩টি মিলে ১টি এজ উল্টে থাকলে (OLL Parity) অথবা ২টি এজ অদলবদল হলে (PLL Parity: 2R2 U2 2R2 Uw2 2R2 2U2) এই বিশেষ সূত্র প্রয়োগ করুন।',
        demo: ['2R2', 'U2', '2R2', 'Uw2', '2R2', '2U2'],
        startFromInverse: true,
      },
    ],
    extraEn: [
      { title: 'Flipping an Edge in Place', body: 'Use R U R\' F R\' F\' R to flip the Front-Right edge during edge pairing without breaking centers.' },
    ],
    extraBn: [
      { title: 'জায়গায় রেখে এজ ফ্লিপ করার সূত্র', body: 'এজ পেয়ারিংয়ের সময় সামনের ডানের (FR) এজ উল্টাতে R U R\' F R\' F\' R সূত্রটি ব্যবহার করা হয়।' },
    ],
  },
  5: {
    titleEn: "5×5 Professor's Cube — Reduction Method",
    titleBn: '৫×৫ প্রফেসরস কিউব — সম্পূর্ণ নিয়ম (রিডাকশন)',
    stepsEn: [
      {
        heading: '1. Build 3×3 Centers (Fixed + T + X Centers)',
        badge: 'Step 1 · Centers',
        body: 'Use the fixed middle center as your anchor, solve X-centers (corners of the 3×3 center) and T-centers (edges of the 3×3 center).',
        demo: ['2R', "U'", "2L'", 'U', "2R'", "U'", '2L', 'U'],
        startFromInverse: true,
      },
      {
        heading: '2. Pair 12 Tredges (Middle Edge + 2 Wings)',
        badge: 'Step 2 · Tredges',
        body: 'Attach both outer wings onto each matching middle edge using 2U/2D slicing and R U R\' F R\' F\' R flipping.',
        demo: ['R', 'U', "R'", 'F', "R'", "F'", 'R'],
        startFromInverse: true,
      },
      {
        heading: '3. Fix Wing Flip Parity & Solve as 3×3',
        badge: 'Step 3 · 3×3',
        body: 'If one tredge has its two wings swapped, fix it with the edge-parity algorithm, then solve 1st layer, 2nd layer, Plus, and corners just like a 3×3!',
        demo: ['Rw2', 'B2', 'U2', 'Lw', 'U2', "Rw'", 'U2', 'Rw', 'U2', 'F2', 'Rw', 'F2', "Lw'", 'B2', 'Rw2'],
        startFromInverse: true,
      },
    ],
    stepsBn: [
      {
        heading: '১. ৩×৩ সেন্টার তৈরি (ফিক্সড + টি + এক্স সেন্টার)',
        badge: 'ধাপ ১ · সেন্টার',
        body: '৫×৫-এ মাঝের সেন্টার ফিক্সড থাকে। চারপাশে এক্স-সেন্টার ও টি-সেন্টার বসিয়ে প্রতিটি দিকে ৩×৩ সেন্টার ব্লক তৈরি করুন।',
        demo: ['2R', "U'", "2L'", 'U', "2R'", "U'", '2L', 'U'],
        startFromInverse: true,
      },
      {
        heading: '২. ১২টি ট্রেজ (মাঝের এজ + ২টি উইং) পেয়ার করা',
        badge: 'ধাপ ২ · ট্রেজ',
        body: 'মাঝের এজের রঙ দেখে তার দুপাশে একই রঙের ২টি উইং এজ 2U/2D স্লাইস ও ফ্লিপ সূত্র দিয়ে যুক্ত করুন।',
        demo: ['R', 'U', "R'", 'F', "R'", "F'", 'R'],
        startFromInverse: true,
      },
      {
        heading: '৩. উইং প্যারিটি ও ৩×৩ নিয়মে সম্পূর্ণ সমাধান',
        badge: 'ধাপ ৩ · ৩×৩',
        body: 'কোনো ১টি এজের দুপাশের উইং অদলবদল হলে প্যারিটি সূত্র দিয়ে ঠিক করে ৩×৩-এর ৭ ধাপেই পুরো ৫×৫ সমাধান করুন!',
        demo: ['Rw2', 'B2', 'U2', 'Lw', 'U2', "Rw'", 'U2', 'Rw', 'U2', 'F2', 'Rw', 'F2', "Lw'", 'B2', 'Rw2'],
        startFromInverse: true,
      },
    ],
    extraEn: [
      { title: 'No Corner/Edge Swap Parity on 5×5!', body: 'Unlike 4×4, 5×5 has fixed centers and middle edges, so once tredges are paired you never get PLL swap parity!' },
    ],
    extraBn: [
      { title: '৫×৫-এ ৩×৩ PLL প্যারিটি হয় না!', body: '৪×৪-এর মতো ৫×৫-এ কর্নার বা ২-এজ সোয়াপ প্যারিটি আসে না, শুধু একক এজের উইং ফ্লিপ প্যারিটি আসতে পারে।' },
    ],
  },
};

export const TutorialView: React.FC = () => {
  const { settings } = useAppStore();
  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const [selectedSize, setSelectedSize] = useState<CubeSize>(3);
  const [demoState, setDemoState] = useState(() => createSolvedState(3));
  const [activeSeq, setActiveSeq] = useState<string[]>([]);
  const [seqIndex, setSeqIndex] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [pendingAnim, setPendingAnim] = useState<{ id: number; notation: string } | null>(null);
  const [, setAnimSeq] = useState(0);
  const [activeNotation, setActiveNotation] = useState<string>('R');
  const [selectedStepIdx, setSelectedStepIdx] = useState<number | null>(null);

  useEffect(() => {
    setDemoState(createSolvedState(selectedSize));
    setActiveSeq([]);
    setSeqIndex(0);
    setIsAutoPlaying(false);
    setPendingAnim(null);
    setSelectedStepIdx(null);
  }, [selectedSize]);

  useEffect(() => {
    if (!isAutoPlaying || seqIndex >= activeSeq.length) {
      if (isAutoPlaying && seqIndex >= activeSeq.length) {
        setIsAutoPlaying(false);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      const m = activeSeq[seqIndex];
      setDemoState((s) => applyMove(s, m, selectedSize));
      setAnimSeq((id) => {
        const nextId = id + 1;
        setPendingAnim({ id: nextId, notation: m });
        return nextId;
      });
      setActiveNotation(m);
      setSeqIndex((i) => i + 1);
    }, Math.max(420, 950 / Math.max(0.25, settings.animationSpeed)));
    return () => window.clearTimeout(timer);
  }, [isAutoPlaying, seqIndex, activeSeq, selectedSize, settings.animationSpeed]);

  const runSingleDemo = (notation: string) => {
    setIsAutoPlaying(false);
    setActiveSeq([]);
    setSeqIndex(0);
    setDemoState((s) => applyMove(s, notation, selectedSize));
    setAnimSeq((id) => {
      const nextId = id + 1;
      setPendingAnim({ id: nextId, notation });
      return nextId;
    });
    setActiveNotation(notation);
  };

  const loadStepDemo = (step: TutorialStep, idx: number, autoPlay: boolean) => {
    const base = createSolvedState(selectedSize);
    const startState = step.startFromInverse
      ? applyMoves(base, invertMoves(step.demo), selectedSize)
      : base;
    setDemoState(startState);
    setPendingAnim(null);
    setActiveSeq([...step.demo]);
    setSeqIndex(0);
    setActiveNotation(step.demo[0] || 'R');
    setSelectedStepIdx(idx);
    setIsAutoPlaying(autoPlay);
  };

  const stepOneDemoMove = () => {
    if (seqIndex >= activeSeq.length) return;
    setIsAutoPlaying(false);
    const m = activeSeq[seqIndex];
    setDemoState((s) => applyMove(s, m, selectedSize));
    setAnimSeq((id) => {
      const nextId = id + 1;
      setPendingAnim({ id: nextId, notation: m });
      return nextId;
    });
    setActiveNotation(m);
    setSeqIndex((i) => i + 1);
  };

  const guide = SIZE_GUIDES[selectedSize];
  const steps = lang === 'bn' ? guide.stepsBn : guide.stepsEn;
  const extras = lang === 'bn' ? guide.extraBn : guide.extraEn;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div
        className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-cyan-400" />
            <span>{t.tutorial.title}</span>
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {t.tutorial.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {([2, 3, 4, 5] as CubeSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSelectedSize(sz)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                selectedSize === sz
                  ? 'bg-cyan-600 text-white border-cyan-500'
                  : isDark
                  ? 'bg-[#0f172a] border-[#253659] text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {sz}×{sz}
            </button>
          ))}
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left: Sticky 3D Demonstration Cube + Sequence Stepper + Notation */}
        <div className="contents lg:block lg:col-span-5 lg:space-y-4 lg:sticky lg:top-24">
          <div
            className={`relative mobile-cube-sticky h-[225px] sm:h-[320px] lg:h-[360px] rounded-2xl border overflow-hidden shadow-md lg:shadow-none ${
              isDark
                ? 'bg-[#0b1120] border-[#253659]'
                : 'bg-slate-100 border-slate-200 shadow-sm'
            }`}
          >
            <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-xl bg-[#111c33] border border-white/10 text-xs text-slate-100 max-w-[78%]">
              <strong className="font-mono text-cyan-400 mr-2">{activeNotation}</strong>
              <span>{getMoveDescription(activeNotation, lang)}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAutoPlaying(false);
                setActiveSeq([]);
                setSeqIndex(0);
                setPendingAnim(null);
                setDemoState(createSolvedState(selectedSize));
              }}
              className="absolute top-3 right-3 z-10 p-2 rounded-xl bg-[#111c33] border border-white/10 text-slate-100 hover:bg-[#192847]"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <Cube3DViewer
              size={selectedSize}
              state={demoState}
              pendingAnimation={pendingAnim}
              animationSpeed={settings.animationSpeed}
            />
          </div>

          {/* Interactive Sequence Controls when a Step Demo is loaded */}
          {activeSeq.length > 0 && (
            <div
              className={`rounded-2xl border p-4 space-y-3 ${
                isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-cyan-400">
                  {selectedStepIdx !== null && steps[selectedStepIdx]?.heading}
                </span>
                <span className="font-mono text-slate-300">
                  {seqIndex}/{activeSeq.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeSeq.map((m, idx) => (
                  <span
                    key={idx}
                    className={`px-2 py-1 rounded-lg font-mono text-xs font-bold ${
                      idx === seqIndex
                        ? 'bg-cyan-600 text-white ring-2 ring-cyan-400'
                        : idx < seqIndex
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : isDark
                        ? 'bg-[#0f172a] text-slate-300 border border-[#253659]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {m}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedStepIdx !== null) {
                      loadStepDemo(steps[selectedStepIdx], selectedStepIdx, true);
                    }
                  }}
                  className="py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold hover:bg-cyan-500 transition flex items-center justify-center gap-1"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{lang === 'bn' ? 'আবার দেখুন' : 'Replay'}</span>
                </button>

                <button
                  type="button"
                  disabled={seqIndex >= activeSeq.length}
                  onClick={stepOneDemoMove}
                  className="py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 disabled:opacity-40 transition flex items-center justify-center gap-1"
                >
                  <StepForward className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? '১ ধাপ' : '1 Step'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedStepIdx !== null) {
                      loadStepDemo(steps[selectedStepIdx], selectedStepIdx, false);
                    }
                  }}
                  className={`py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 ${
                    isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'শুরুতে' : 'Reset'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Move Notation Pad */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200'
            }`}
          >
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {t.tutorial.notationTitle}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {NOTATION_LIST.filter((m) => !(selectedSize < 4 && (m === 'Rw' || m === '2R'))).map(
                (m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => runSingleDemo(m)}
                    className={`px-3 py-1.5 rounded-xl font-mono font-bold text-xs border transition ${
                      activeNotation === m
                        ? 'bg-cyan-600 text-white border-cyan-500'
                        : isDark
                        ? 'bg-[#0f172a] border-[#253659] text-slate-200 hover:border-cyan-500'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {m}
                  </button>
                )
              )}
            </div>
            <p className="text-xs text-slate-300">
              {lang === 'bn'
                ? "অক্ষর = ঘড়ির কাঁটার দিকে ৯০° · ' (প্রাইম) = বিপরীতে ৯০° · 2 = ১৮০°"
                : "Letter = 90° clockwise · ' (prime) = 90° counter-clockwise · 2 = 180°"}
            </p>
          </div>
        </div>

        {/* Right: Anatomy, Full Step-by-Step Guide, Extra Rules & CFOP Intro */}
        <div className="lg:col-span-7 space-y-4">
          {/* Cube Parts */}
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <h2 className="font-bold text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-400" />
              <span>{t.tutorial.partsTitle}</span>
            </h2>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className={`p-3 rounded-2xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                <div className="font-bold text-amber-400 mb-1">
                  {lang === 'bn' ? 'সেন্টার (মাঝের ১টি)' : 'Centers (1 color)'}
                </div>
                <p className={isDark ? 'text-slate-200' : 'text-slate-600'}>
                  {lang === 'bn'
                    ? '৩×৩ ও ৫×৫-এ মাঝের সেন্টার স্থির থাকে; ৪×৪-এ ৪টি সেন্টার পিস মিলাতে হয়।'
                    : 'Fixed reference on 3×3 & 5×5. Movable 2×2/3×3 blocks on 4×4 & 5×5.'}
                </p>
              </div>
              <div className={`p-3 rounded-2xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                <div className="font-bold text-emerald-400 mb-1">
                  {lang === 'bn' ? 'এজ / মাঝ (২টি রঙ)' : 'Edges (2 colors)'}
                </div>
                <p className={isDark ? 'text-slate-200' : 'text-slate-600'}>
                  {lang === 'bn'
                    ? 'প্রতি কিউবে ১২টি এজ। ৪×৪ ও ৫×৫-এ উইং এজগুলোকে আগে পেয়ার করতে হয়।'
                    : '12 edge positions between corners. Paired into dedges/tredges on 4×4 & 5×5.'}
                </p>
              </div>
              <div className={`p-3 rounded-2xl border ${isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'}`}>
                <div className="font-bold text-rose-400 mb-1">
                  {lang === 'bn' ? 'কর্নার / কোণা (৩টি রঙ)' : 'Corners (3 colors)'}
                </div>
                <p className={isDark ? 'text-slate-200' : 'text-slate-600'}>
                  {lang === 'bn'
                    ? '২×২ থেকে ৫×৫ সব কিউবেই ৮টি কর্নার থাকে।'
                    : 'Every cube from 2×2 to 5×5 has 8 three-sticker corners.'}
                </p>
              </div>
            </div>
          </div>

          {/* Complete Step-by-Step Guide */}
          <div
            className={`rounded-2xl border p-5 space-y-4 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <h2 className="font-bold text-base flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'bn' ? guide.titleBn : guide.titleEn}</span>
            </h2>

            <div className="space-y-3">
              {steps.map((st, idx) => {
                const active = selectedStepIdx === idx;
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border flex flex-col gap-3 transition ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : isDark
                        ? 'bg-[#0f172a]/75 border-[#253659]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {st.badge && (
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 text-[10px] font-extrabold border border-cyan-500/30">
                              {st.badge}
                            </span>
                          )}
                          <span className="font-bold text-sm text-cyan-400">{st.heading}</span>
                        </div>
                        <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                          {st.body}
                        </p>
                        {st.tip && (
                          <p className="text-[11px] text-amber-400 flex items-start gap-1 pt-0.5">
                            <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{st.tip}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                        <button
                          type="button"
                          onClick={() => loadStepDemo(st, idx, true)}
                          className="px-3.5 py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold hover:bg-cyan-500 transition flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{t.tutorial.watchDemo}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => loadStepDemo(st, idx, false)}
                          className={`px-3 py-2 rounded-xl border text-xs font-bold transition ${
                            isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {lang === 'bn' ? 'ধাপে ধাপে' : 'Step'}
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-slate-300 bg-[#0f172a]/70 px-2.5 py-1.5 rounded-lg border border-[#253659]">
                      {st.demo.join(' ')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Extra Rules & Tips */}
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <h2 className="font-bold text-base flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400" />
              <span>
                {lang === 'bn' ? 'অতিরিক্ত নিয়ম ও স্পিডকিউবিং টিপস' : 'Extra Rules & Pro Tips'}
              </span>
            </h2>
            <div className="space-y-2.5">
              {extras.map((ex, i) => (
                <div
                  key={i}
                  className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                    isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="font-bold text-amber-400">{ex.title}</div>
                  <p className={isDark ? 'text-slate-200' : 'text-slate-600'}>{ex.body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 3x3 CFOP Conceptual Overview */}
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <h2 className="font-bold text-base">{t.tutorial.cfopTitle}</h2>
            <p className="text-xs text-slate-300">
              {lang === 'bn'
                ? 'দ্রুতগতির ৩×৩ সমাধানের জন্য স্পিডকিউবাররা ৪-ধাপের CFOP পদ্ধতি শেখেন (আমাদের সল্ভার বিগিনারে LBL এবং অ্যাডভান্সডে Kociemba ব্যবহার করে):'
                : 'Speedcubers transition from Beginner Layer-by-Layer to CFOP (our Solver uses LBL for Beginner and Kociemba Two-Phase for Advanced):'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                { k: 'Cross', d: lang === 'bn' ? 'নিচে ৪টি ক্রস এজ' : '4 bottom edges' },
                { k: 'F2L', d: lang === 'bn' ? 'কর্নার+এজ একসাথে' : 'First 2 Layers pairs' },
                { k: 'OLL', d: lang === 'bn' ? 'উপরের সব রঙ মেলানো' : 'Orient Last Layer' },
                { k: 'PLL', d: lang === 'bn' ? 'শেষ স্তরের পজিশন' : 'Permute Last Layer' },
              ].map((item) => (
                <div
                  key={item.k}
                  className={`p-3 rounded-xl border ${
                    isDark ? 'bg-[#0f172a]/75 border-[#253659]' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="font-extrabold text-indigo-400">{item.k}</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{item.d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
