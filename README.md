# RxJS vs. Imperative State Playground (Search-as-you-Type)

An interactive React TypeScript playground illustrating the power of **RxJS Observables** over traditional **imperative React state** when managing asynchronous data streams and preventing network race conditions.

---

## ⚡ The Challenge: Search-As-You-Type

Asynchronous operations triggered by user interactions (like searching database items as the user types) present two common issues:
1. **Keystroke Storms**: Firing an API request on every keystroke wastes server resources.
2. **Out-of-Order Race Conditions**: Because server latencies fluctuate, a request sent *earlier* (e.g. for the query `"re"`) might take longer to resolve than a request sent *later* (e.g. for `"react"`). If the slower, older request resolves last, it will overwrite the state, leaving the UI showing out-of-sync data.

---

## 🛠 Side-by-Side Comparison

This application demonstrates both approaches side-by-side using a mock API configured with a randomized latency delay between **200ms and 900ms**:

### 1. Vanilla React (Imperative)
* **Strategy**: Instantly fires a Promise-based request to the API on every single keystroke.
* **Problem**:
  * No debouncing occurs, leading to high query volumes.
  * The UI is highly susceptible to race conditions. If you type a word quickly (like `"react"`), the results section will occasionally settle on the results for `"re"` or `"rea"` because those slow requests resolved last.

### 2. RxJS Observables (Reactive)
* **Strategy**: keystrokes are piped through a declarative stream:
  ```typescript
  searchSubject.current.pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap(query => 
      searchApiRxjs(query, () => updateLogStatus(logId, 'cancelled'))
    )
  )
  ```
* **Solution**:
  * `debounceTime(300)` filters key input storms, only dispatching requests after the user pauses typing for 300ms.
  * `distinctUntilChanged()` prevents duplicate requests.
  * `switchMap()` automatically unsubscribes from the previous search observable when a new query is dispatched. This triggers **native source cancellation** (similar to an HTTP `AbortController`), clearing the pending timers.

---

## 📊 Live Network Log Visualizer

Below the search inputs, the playground displays a real-time log of every network request sent:
* **Pending**: Requests currently in-flight (marked with a spinner).
* **Completed**: Successfully resolved requests, showing the network latency in milliseconds.
* **Cancelled**: Requests aborted by the RxJS `switchMap` pipe (rendered in red with a strike-through). *Notice how RxJS keeps your UI state perfectly consistent, whereas Vanilla React lets stale requests overwrite newer data.*

---

## 📂 Code Structure

* **[App.tsx](file:///c:/Users/moham/OneDrive/Skrivbord/rxjs-playground/src/App.tsx)**: Main dashboard, layout, state management, and the RxJS pipeline subscription.
* **[searchApi.ts](file:///c:/Users/moham/OneDrive/Skrivbord/rxjs-playground/src/services/searchApi.ts)**: Contains `searchApiPromise` (Promise-based for Vanilla column) and `searchApiRxjs` (Native Observable supporting unsubscription cancellation).
* **[index.css](file:///c:/Users/moham/OneDrive/Skrivbord/rxjs-playground/src/index.css)**: Core design system styling (deep dark mode, neon indicators, split columns).

---

## 🚀 Getting Started

To run the application locally:

### 1. Install dependencies
```bash
npm install
```

### 2. Run the development server
```bash
npm run dev
```
Open **[http://localhost:5173/](http://localhost:5173/)** in your browser.

### 3. Build for production
```bash
npm run build
```
