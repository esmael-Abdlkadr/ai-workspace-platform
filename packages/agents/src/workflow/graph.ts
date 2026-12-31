import { END, START, StateGraph } from '@langchain/langgraph';
import {
  criticNode,
  memoryNode,
  recallNode,
  researcherNode,
  routeAfterCritic,
  routeFromStart,
  waitNode,
  writerNode,
} from './nodes.js';
import { WorkflowAnnotation } from './state.js';

export const workflow = new StateGraph(WorkflowAnnotation)
  .addNode('recall', recallNode)
  .addNode('researcher', researcherNode)
  .addNode('writer', writerNode)
  .addNode('critic', criticNode)
  .addNode('wait', waitNode)
  .addNode('memory', memoryNode)
  .addConditionalEdges(START, routeFromStart, ['recall', 'researcher', 'memory'])
  .addEdge('recall', 'researcher')
  .addEdge('researcher', 'writer')
  .addEdge('writer', 'critic')
  .addConditionalEdges('critic', routeAfterCritic, ['writer', 'wait'])
  .addEdge('wait', END)
  .addEdge('memory', END)
  .compile();
