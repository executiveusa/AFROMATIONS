// Turns the answers from the Hana chat into the same entry the forms send.
export type HanaAnswers = {
  projectType: string
  details: string
  timeline: string
  name: string
  email: string
}

export function hanaRequest(answers: HanaAnswers, consent: boolean, website = '') {
  return {
    kind: 'project',
    projectType: answers.projectType,
    message: answers.details,
    timeline: answers.timeline,
    name: answers.name,
    email: answers.email,
    consent,
    website,
  }
}
