import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: Index,
})

function Index() {
  return (
    <main className="container mx-auto px-4">
      <h1 className="text-2xl font-bold">LLMPrice</h1>
    </main>
  )
}
