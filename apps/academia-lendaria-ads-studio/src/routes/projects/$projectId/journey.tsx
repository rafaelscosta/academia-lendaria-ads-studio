import { createFileRoute } from '@tanstack/react-router';
import { ProjectJourney } from '@/components/project-journey';

export const Route = createFileRoute('/projects/$projectId/journey')({
  validateSearch: (search: Record<string, unknown>) => {
    if (search.run === undefined) return {}
    if (typeof search.run !== 'string' || search.run.length === 0 || search.run.length > 200
      || [...search.run].some((character) => {
        const code = character.charCodeAt(0)
        return code <= 31 || code === 127
      })) throw new Error('Seleção de revisão inválida.')
    return { run: search.run }
  },
  component: JourneyRoute,
});

function JourneyRoute() {
  const { projectId } = Route.useParams();
  const { run } = Route.useSearch();
  return <ProjectJourney projectId={projectId} selectedRunId={run} />;
}
