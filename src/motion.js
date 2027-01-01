// Animations follow the system setting until the visitor chooses. index.html applies the choice before the first paint.
export const motionIsOn = () => document.documentElement.dataset.motion === 'on'

export function setMotion(on) {
  document.documentElement.dataset.motion = on ? 'on' : 'off'
  try {
    localStorage.setItem('motion', on ? 'on' : 'off')
  } catch {
    // Without storage the choice lasts for this visit.
  }
}
