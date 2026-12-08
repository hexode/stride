export const instructions: Record<
  string,
  { steps: string[]; count: string; cue: string }
> = {
  squat: {
    steps: [
      "Stand in front of a stable chair with your feet about shoulder-width apart. Hold the kettlebell at your chest with both hands.",
      "Bend your hips and knees, lowering slowly until you lightly touch the chair. Keep your whole foot on the floor.",
      "Stand up smoothly, keeping your knees aligned with your toes.",
    ],
    count: "One descent and return is one repetition.",
    cue: "Do not drop onto the chair or lift your heels.",
  },
  row: {
    steps: [
      "Support one hand on a stable bench. Hinge at your hips with slightly bent knees and hold the kettlebell in the other hand.",
      "Pull the kettlebell toward your side, moving your elbow back without rotating your torso.",
      "Lower slowly. Repeat on the other side.",
    ],
    count: "Repetitions are per side. Enter the weight of one kettlebell.",
    cue: "Do not swing your torso to lift the weight.",
  },
  press: {
    steps: [
      "Lie on your back with bent knees and feet on the floor. Hold the kettlebell near your chest with a straight wrist.",
      "Press the kettlebell above your shoulder.",
      "Lower until your upper arm gently touches the floor. Switch arms after the set.",
    ],
    count: "Repetitions are per arm. Enter the weight of one kettlebell.",
    cue: "Do not slam your elbow into the floor or arch your lower back.",
  },
  suitcase: {
    steps: [
      "Stand upright with a kettlebell in one hand at your side.",
      "Walk with short, controlled steps while keeping your torso upright.",
      "Set the kettlebell down carefully and repeat on the other side.",
    ],
    count: "Time is per side. Enter the weight of one kettlebell.",
    cue: "Avoid leaning toward or away from the weight.",
  },
  pallof: {
    steps: [
      "Secure a resistance band at chest height. Stand sideways to the anchor and hold the band at your chest with both hands.",
      "Extend your arms forward while resisting rotation.",
      "Return your hands to your chest. Repeat facing the other direction.",
    ],
    count:
      "One extension and return is one repetition per side. Enter 0 kg for an unmeasured band resistance.",
    cue: "Keep your torso facing forward.",
  },
  deadlift: {
    steps: [
      "Place the kettlebell between your feet.",
      "Hinge at your hips, bend your knees slightly, and grasp the handle with both hands.",
      "Stand up by extending your hips and legs. Hinge back and lower the kettlebell under control.",
    ],
    count: "One lift and return is one repetition.",
    cue: "Do not jerk the weight or lean back at the top.",
  },
  split: {
    steps: [
      "Use a split stance with one foot forward and your rear heel raised.",
      "Bend both knees and lower vertically through a controlled range.",
      "Stand up without moving your feet. Switch legs after the set.",
    ],
    count: "Repetitions are per leg.",
    cue: "Keep enough space between your feet to maintain balance.",
  },
  band: {
    steps: [
      "Secure a band in front of you around lower-chest height. Hold its ends and step back to create light tension.",
      "Pull your hands toward your sides, moving your elbows back.",
      "Extend your arms slowly while controlling the band.",
    ],
    count:
      "One pull and return is one repetition. Enter 0 kg for an unmeasured band resistance.",
    cue: "Do not rock your torso or shrug your shoulders.",
  },
  farmer: {
    steps: [
      "Stand upright with a kettlebell in each hand.",
      "Walk with short steps without swinging the weights.",
      "Stop and lower the kettlebells carefully.",
    ],
    count: "Enter seconds and the combined weight of both kettlebells.",
    cue: "Keep your torso upright.",
  },
  bridge: {
    steps: [
      "Lie on your back with bent knees and feet about hip-width apart.",
      "Press your feet into the floor and lift your hips by contracting your glutes.",
      "Lower slowly. For the weighted variation, secure the weight over your hips with padding underneath.",
    ],
    count: "One lift and return is one repetition. Enter 0 kg when unweighted.",
    cue: "Do not gain height by arching your lower back.",
  },
  step: {
    steps: [
      "Place one whole foot on a stable low platform.",
      "Step up using the leg on the platform. Hold a support if needed.",
      "Lower slowly and repeat. Switch the leading leg after the set.",
    ],
    count: "One step up and down is one repetition per leg.",
    cue: "Avoid pushing off abruptly with the foot on the floor.",
  },
  rack: {
    steps: [
      "Hold the kettlebell at your shoulder, resting against your forearm, with your elbow close to your torso and wrist straight.",
      "Stand upright and breathe normally for the target time.",
      "Lower carefully and repeat on the other side.",
    ],
    count: "Time is per side. Enter the weight of one kettlebell.",
    cue: "Do not lean back.",
  },
  rdl: {
    steps: [
      "Hold a stable support with one hand. Keep the supporting knee slightly bent and hold the kettlebell in your other hand.",
      "Hinge at your hips while extending your free leg behind you. Use a controlled range of motion.",
      "Return to the starting position and repeat on the other side.",
    ],
    count: "One hinge and return is one repetition per leg.",
    cue: "Keep your hips level rather than rotating them outward.",
  },
  lunge: {
    steps: [
      "Stand steadily with the kettlebell at your shoulder.",
      "Step backward and bend both knees through a controlled range.",
      "Push through your front foot to return. Repeat on both sides.",
    ],
    count: "One backward step and return is one repetition per leg.",
    cue: "Keep the front foot stable.",
  },
  kneel: {
    steps: [
      "Kneel on one knee with padding underneath and the other foot in front. Hold the kettlebell at the shoulder on the kneeling side.",
      "Press upward while keeping your torso steady.",
      "Lower slowly to your shoulder. Repeat on the other side.",
    ],
    count: "One press and return is one repetition per arm.",
    cue: "Do not arch your lower back to press higher.",
  },
  offset: {
    steps: [
      "Stand upright holding kettlebells of different weights.",
      "Walk with short, controlled steps.",
      "After the target time, swap the kettlebells between hands and repeat.",
    ],
    count:
      "Time is per arrangement. Enter the combined weight of both kettlebells.",
    cue: "Avoid leaning toward the heavier weight.",
  },
  chop: {
    steps: [
      "Secure a band above shoulder height. Stand sideways to the anchor and hold it with both hands.",
      "Move your hands diagonally toward the opposite hip through a small, controlled range.",
      "Return slowly and repeat on the other side.",
    ],
    count:
      "One diagonal pull and return is one repetition per side. Enter 0 kg for an unmeasured band resistance.",
    cue: "Avoid sudden twisting or pulling through pain.",
  },
};
