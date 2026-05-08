import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { join } from 'path'

const MIGRATION_FILE = '20260508000001_add_auth_fields_to_tasks.sql'
const MIGRATION_PATH = join(__dirname, MIGRATION_FILE)

describe('Migration 2.1: add_auth_fields_to_tasks', () => {
  it('migration file exists', () => {
    expect(existsSync(MIGRATION_PATH)).toBe(true)
  })

  describe('column definitions', () => {
    let sql: string

    beforeEach(() => {
      sql = readFileSync(MIGRATION_PATH, 'utf-8')
    })

    it('adds created_by column referencing auth.users', () => {
      expect(sql).toMatch(/created_by\s+UUID\s+REFERENCES\s+auth\.users\(id\)/i)
    })

    it('created_by is nullable (no NOT NULL constraint on that column)', () => {
      // The column definition should NOT include NOT NULL immediately after the FK reference
      // We verify it doesn't say "created_by UUID ... NOT NULL"
      const createdByLine = sql
        .split('\n')
        .find((line) => /created_by\s+UUID/i.test(line))
      expect(createdByLine).toBeDefined()
      expect(createdByLine).not.toMatch(/NOT\s+NULL/i)
    })

    it('adds assigned_to column referencing auth.users', () => {
      expect(sql).toMatch(/assigned_to\s+UUID\s+REFERENCES\s+auth\.users\(id\)/i)
    })

    it('adds updated_at column as TIMESTAMPTZ NOT NULL DEFAULT now()', () => {
      expect(sql).toMatch(/updated_at\s+TIMESTAMPTZ\s+NOT\s+NULL\s+DEFAULT\s+now\(\)/i)
    })
  })

  describe('indexes', () => {
    let sql: string

    beforeEach(() => {
      sql = readFileSync(MIGRATION_PATH, 'utf-8')
    })

    it('creates tasks_created_by_idx on taskmanager.tasks(created_by)', () => {
      expect(sql).toMatch(/CREATE\s+INDEX.*tasks_created_by_idx.*ON\s+taskmanager\.tasks\s*\(\s*created_by\s*\)/i)
    })

    it('creates tasks_assigned_to_idx on taskmanager.tasks(assigned_to)', () => {
      expect(sql).toMatch(/CREATE\s+INDEX.*tasks_assigned_to_idx.*ON\s+taskmanager\.tasks\s*\(\s*assigned_to\s*\)/i)
    })
  })

  describe('RLS policies', () => {
    let sql: string

    beforeEach(() => {
      sql = readFileSync(MIGRATION_PATH, 'utf-8')
    })

    it('defines tasks_select_policy', () => {
      expect(sql).toMatch(/tasks_select_policy/i)
    })

    it('defines tasks_insert_policy', () => {
      expect(sql).toMatch(/tasks_insert_policy/i)
    })

    it('defines tasks_update_policy', () => {
      expect(sql).toMatch(/tasks_update_policy/i)
    })

    it('SELECT policy targets authenticated role', () => {
      expect(sql).toMatch(/tasks_select_policy[\s\S]*?TO\s+authenticated/i)
    })

    it('INSERT policy targets authenticated role', () => {
      expect(sql).toMatch(/tasks_insert_policy[\s\S]*?TO\s+authenticated/i)
    })

    it('UPDATE policy targets authenticated role', () => {
      expect(sql).toMatch(/tasks_update_policy[\s\S]*?TO\s+authenticated/i)
    })

    it('includes created_by IS NULL for legacy task visibility', () => {
      expect(sql).toMatch(/created_by\s+IS\s+NULL/i)
    })

    it('uses (SELECT auth.uid()) pattern for RLS performance (not bare auth.uid())', () => {
      // Must contain the subquery pattern
      expect(sql).toMatch(/\(SELECT\s+auth\.uid\(\)\)/i)
      // In non-comment lines, auth.uid() must always be wrapped in (SELECT ...)
      // Strip SQL line comments before checking
      const sqlWithoutComments = sql
        .split('\n')
        .filter((line) => !line.trimStart().startsWith('--'))
        .join('\n')
      const barePattern = /(?<!\(SELECT\s)auth\.uid\(\)/gi
      const matches = sqlWithoutComments.match(barePattern)
      expect(matches).toBeNull()
    })

    it('SELECT policy checks created_by or assigned_to or created_by IS NULL', () => {
      // Find the SELECT policy block and verify it has all three conditions
      const selectPolicyMatch = sql.match(
        /tasks_select_policy[\s\S]*?USING\s*\(([\s\S]*?)\);/i
      )
      expect(selectPolicyMatch).not.toBeNull()
      const usingClause = selectPolicyMatch![1]
      expect(usingClause).toMatch(/created_by/i)
      expect(usingClause).toMatch(/assigned_to/i)
      expect(usingClause).toMatch(/created_by\s+IS\s+NULL/i)
    })

    it('INSERT policy uses WITH CHECK with auth.uid() = created_by', () => {
      const insertPolicyMatch = sql.match(
        /tasks_insert_policy[\s\S]*?WITH\s+CHECK\s*\(([\s\S]*?)\);/i
      )
      expect(insertPolicyMatch).not.toBeNull()
      const checkClause = insertPolicyMatch![1]
      expect(checkClause).toMatch(/created_by/i)
      expect(checkClause).toMatch(/auth\.uid\(\)/i)
    })

    it('UPDATE policy has both USING and WITH CHECK clauses', () => {
      const updatePolicyBlock = sql.match(
        /tasks_update_policy[\s\S]*?;/i
      )
      expect(updatePolicyBlock).not.toBeNull()
      const block = updatePolicyBlock![0]
      expect(block).toMatch(/USING/i)
      expect(block).toMatch(/WITH\s+CHECK/i)
    })
  })
})
