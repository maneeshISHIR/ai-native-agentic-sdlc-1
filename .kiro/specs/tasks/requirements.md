# Requirements Document

## Introduction
The Task Manager application currently has no task management functionality. This document defines the requirements for Sprint 1: a shared, global task list where any visitor can create tasks, view all pending and completed tasks, and mark tasks as complete. No authentication is required in this sprint — all visitors share one task list.

## Boundary Context
- **In scope**: creating tasks (title required, description optional), viewing all tasks in labelled Todo and Done sections, marking tasks complete (one-way, no undo), a single shared global task list with no per-user separation
- **Out of scope**: user authentication, task assignment to specific users, task deletion or archiving, editing tasks after creation, labels, due dates, priority, pagination
- **Adjacent expectations**: none — this is the first feature in the application with no upstream spec dependencies; Sprint 2 will add authentication and user assignment on top of this foundation

## Requirements

### Requirement 1: Task Creation

**Objective:** As a team member, I want to create a task with a title and optional description, so that I can add work items to the shared task list.

#### Acceptance Criteria
1. When a user submits the create task form with a non-empty title, the Task Manager shall add the new task to the Todo section immediately without a full page reload.
2. When a user successfully creates a task, the Task Manager shall clear the create task form fields.
3. If a user submits the create task form with an empty or whitespace-only title, the Task Manager shall display a validation error message and not create the task.
4. The Task Manager shall allow a task to be submitted with a title only, treating the description field as optional.
5. If task creation fails due to a server error, the Task Manager shall display an error message and leave the form fields populated so the user can retry.

### Requirement 2: Task List Display

**Objective:** As a team member, I want to view all tasks organized into Todo and Done sections, so that I can see what work is pending and what has been completed.

#### Acceptance Criteria
1. The Task Manager shall display all tasks with a "todo" status in a clearly labelled Todo section.
2. The Task Manager shall display all tasks with a "done" status in a clearly labelled Done section.
3. The Task Manager shall display each task's title on every task entry.
4. Where a task has a description, the Task Manager shall display the description alongside the task title.
5. The Task Manager shall display tasks within each section in reverse chronological order, with the most recently created task appearing first.
6. The Task Manager shall display the task list to any visitor without requiring login or authentication.
7. When a section contains no tasks, the Task Manager shall display an empty state message in that section rather than hiding the section.
8. While the task list is loading from the server, the Task Manager shall display a loading indicator.

### Requirement 3: Task Completion

**Objective:** As a team member, I want to mark a pending task as complete, so that the team can track work that has been finished.

#### Acceptance Criteria
1. When a user activates the complete action on a task in the Todo section, the Task Manager shall move that task to the Done section immediately without a full page reload.
2. When a task is marked complete, the Task Manager shall persist the completed status so that it remains in the Done section after subsequent page reloads.
3. The Task Manager shall not provide a mechanism to move a task from the Done section back to Todo.
4. If marking a task complete fails due to a server error, the Task Manager shall display an error message and leave the task in the Todo section.

### Requirement 4: Shared Global Task List

**Objective:** As a team member, I want the task list to be shared across all visitors, so that the entire team sees the same set of tasks and updates.

#### Acceptance Criteria
1. The Task Manager shall display the same task list to all visitors regardless of their browser, device, or session.
2. When any visitor creates a task, the Task Manager shall persist that task so it is visible to all subsequent visitors who load the page.
3. When any visitor marks a task complete, the Task Manager shall persist that change so it is reflected for all subsequent visitors who load the page.
