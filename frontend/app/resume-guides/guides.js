export const guides = [
  {
    slug: 'ats-resume-format',
    title: 'ATS-Friendly Resume Format',
    description: 'Choose a readable layout, check your PDF or DOCX, and catch formatting problems before applying.',
    sections: [
      {
        title: 'Start with one column and familiar headings',
        body: 'Put your name and contact details at the top of the document body. Follow with clearly named sections such as Experience, Education, and Skills. Keep each job title, employer, date range, and its bullets together so they stay in order when read as plain text.',
      },
      {
        title: 'Follow the employer’s file instructions',
        body: 'If the application requests DOCX or PDF, use that format. For a PDF, export directly from your editor and confirm that the text is selectable. An image-only scan can look fine on screen while leaving your employment history unavailable as text.',
      },
      {
        title: 'Run a two-minute formatting check',
        body: 'Copy the entire exported resume into a plain-text editor. Confirm that contact details appear first, roles and dates stay paired, and every bullet is present. If text appears out of order, simplify the source layout and export again. Review any fields the application portal fills in before submitting.',
      },
    ],
    link: {href: '/resume-templates/', label: 'Browse resume templates'},
  },
  {
    slug: 'resume-keywords',
    title: 'How to Find Resume Keywords in a Job Description',
    description: 'Find relevant skills in a job posting and show them in your resume with specific, honest examples.',
    sections: [
      {
        title: 'Pull out the requirements you can support',
        body: 'Read the responsibilities and qualifications separately. List the tools, credentials, and work activities mentioned in both, then mark the ones you have used. Check eligibility requirements such as a license separately from preferred skills.',
      },
      {
        title: 'Give each important keyword context',
        body: 'Use the job posting’s wording where it accurately describes your work. For a posting that asks for SQL and data validation, an example bullet is “Used SQL to validate weekly order reports and resolved duplicate records before publishing.” Use your actual tools, scope, and outcomes.',
      },
      {
        title: 'Review missing terms before editing',
        body: 'Paste the job posting into the checker with your resume. For each relevant missing term, ask which job, project, or course proves it. Add the detail near that evidence. If you have no example, leave the skill off and use the report to identify what to learn next.',
      },
    ],
    link: {href: '/ats-checker/', label: 'Compare your resume with a job description'},
  },
  {
    slug: 'resume-for-freshers',
    title: 'How to Write a Resume for Freshers',
    description: 'Build your first resume using coursework, projects, internships, and examples of what you contributed.',
    sections: [
      {
        title: 'Put your strongest evidence near the top',
        body: 'Start with your name, email, phone number, and any relevant portfolio link. Recent graduates can lead with Education. If a relevant internship or project is your strongest evidence for the job, place it just after your contact details.',
      },
      {
        title: 'Describe your contribution to each project',
        body: 'Name the project, what you personally did, and what you delivered. For example, “Cleaned 1,200 survey responses in Excel and built pivot tables for a four-person research project.” If you have no metric, name the deliverable or explain who used it.',
      },
      {
        title: 'Tailor your first draft to one job',
        body: 'Pick a posting and highlight three requirements you can demonstrate. Move the corresponding projects or skills higher, remove unrelated detail, and check that each bullet describes an action you took. Open the exported file and verify that your links and contact details work.',
      },
    ],
    link: {href: '/resume-builder/', label: 'Build your first resume'},
  },
];

export const guidesPath = '/resume-guides/';
export const checklistPath = guidesPath + 'resume-checklist/';
