# GitHub Sync Plan for table-join-pivot

## Epic Information
- **Title**: Epic: table-join-pivot
- **Type**: feature
- **Labels**: epic, epic:table-join-pivot, feature

## Epic Content (processed)
The content has been prepared in `/tmp/epic-body.md` and is ready for GitHub issue creation.

## Task Files
Based on the task count check: 3 tasks found

Task files to be synced:
```bash
ls .claude/epics/table-join-pivot/[0-9][0-9][0-9].md
```

## Sync Strategy
- **Small batch**: < 5 tasks, using sequential creation
- **Labels for tasks**: task, epic:table-join-pivot
- **Sub-issue support**: Not available (gh-sub-issue extension not checked)

## Required Steps for GitHub Sync

### 1. Setup GitHub Repository
```bash
# Initialize git repository if not already done
git init

# Add GitHub remote
git remote add origin https://github.com/YOUR_USERNAME/mongo-pivot.git

# Push initial commit
git add .
git commit -m "Initial commit - MongoDB pivot tool with table join feature"
git push -u origin main
```

### 2. Install GitHub CLI Extensions (Optional)
```bash
gh extension install yahsan2/gh-sub-issue
```

### 3. Run Epic Sync
```bash
# Create epic issue
epic_number=$(gh issue create \
  --title "Epic: table-join-pivot" \
  --body-file /tmp/epic-body.md \
  --label "epic,epic:table-join-pivot,feature" \
  --json number -q .number)

# Create task sub-issues
for task_file in .claude/epics/table-join-pivot/[0-9][0-9][0-9].md; do
  [ -f "$task_file" ] || continue
  
  task_name=$(grep '^name:' "$task_file" | sed 's/^name: *//')
  sed '1,/^---$/d; 1,/^---$/d' "$task_file" > /tmp/task-body.md
  
  task_number=$(gh issue create \
    --title "$task_name" \
    --body-file /tmp/task-body.md \
    --label "task,epic:table-join-pivot" \
    --json number -q .number)
    
  echo "$task_file:$task_number" >> /tmp/task-mapping.txt
done
```

### 4. Post-Sync Operations
- Rename task files from 001.md format to issue number format
- Update frontmatter with GitHub URLs
- Update dependencies references
- Create worktree for development

## Current Status
- ✅ Epic content prepared
- ✅ Task files identified (3 tasks)
- ❌ GitHub repository not configured
- ❌ GitHub CLI sync pending repository setup

## Next Steps
1. Configure GitHub repository remote
2. Push initial code to GitHub
3. Run the GitHub sync commands above
4. Update local files with GitHub issue numbers