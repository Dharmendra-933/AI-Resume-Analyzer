'use client';

export default function ErrorPage({reset}) {
  return <main className="frame section"><h1>Something went wrong</h1><p>Your request could not be displayed.</p><button type="button" onClick={reset}>Try again</button></main>;
}
