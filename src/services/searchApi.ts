import { Observable } from 'rxjs';

const ITEMS = [
  "React Hooks Guide",
  "React Server Components Deep Dive",
  "RxJS Patterns for Web Apps",
  "Reactive Programming in JS",
  "TypeScript Clean Code Practices",
  "Vite Build Optimization",
  "Tailwind CSS Layout Tricks",
  "Next.js App Router Architecture",
  "Redux Toolkit Fundamentals",
  "State Management Showdown",
  "Node.js Stream Processing",
  "RxJS Observables vs Promises",
  "Asynchronous Javascript Guide",
  "Event-Driven Microservices in NestJS",
  "Angular Reactive Forms Guide"
];

export interface SearchResult {
  query: string;
  results: string[];
  delay: number;
}

// 1. Version for Imperative Search (Promise-based)
export function searchApiPromise(query: string): Promise<SearchResult> {
  const cleanQuery = query.trim().toLowerCase();
  
  // Random delay between 200ms and 900ms to simulate network latency
  const delay = Math.floor(Math.random() * (900 - 200 + 1)) + 200;
  
  return new Promise((resolve) => {
    setTimeout(() => {
      if (!cleanQuery) {
        resolve({ query, results: [], delay });
        return;
      }
      
      const filtered = ITEMS.filter(item => 
        item.toLowerCase().includes(cleanQuery)
      );
      
      resolve({ query, results: filtered, delay });
    }, delay);
  });
}

// 2. Version for RxJS Search (Observable-based with Native Cancellation support)
export function searchApiRxjs(query: string, onCancel?: () => void): Observable<SearchResult> {
  const cleanQuery = query.trim().toLowerCase();
  
  // Random delay between 200ms and 900ms to simulate network latency
  const delay = Math.floor(Math.random() * (900 - 200 + 1)) + 200;
  
  return new Observable<SearchResult>(subscriber => {
    let completed = false;
    
    const timerId = setTimeout(() => {
      if (!cleanQuery) {
        completed = true;
        subscriber.next({ query, results: [], delay });
        subscriber.complete();
        return;
      }
      
      const filtered = ITEMS.filter(item => 
        item.toLowerCase().includes(cleanQuery)
      );
      
      completed = true;
      subscriber.next({ query, results: filtered, delay });
      subscriber.complete();
    }, delay);
    
    // NATIVE CANCELLATION:
    // If the subscriber unsubscribes before the timeout fires,
    // this cleanup function runs and completely stops the simulated request.
    return () => {
      clearTimeout(timerId);
      if (!completed && onCancel) {
        onCancel();
      }
    };
  });
}
