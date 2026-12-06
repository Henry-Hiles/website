// Numbers for the homepage, fetched at build time. Each has a fallback that
// stays true even if it gets out of date, so a failed fetch never breaks the build.

const format = (n: number) => n.toLocaleString("en")

async function getJson(url: string): Promise<any> {
    try {
        const response = await fetch(url, {
            signal: AbortSignal.timeout(8000),
            headers: { Accept: "application/json" },
        })
        return response.ok ? await response.json() : undefined
    } catch {
        return undefined
    }
}

export const userCountUrl =
    "https://matrix.federated.nexus/_continuwuity/local_user_count"

export async function getUserCount() {
    const json = await getJson(userCountUrl)
    return typeof json?.count === "number" ? format(json.count) : "over 1,200"
}

export const pubPackages = ["material_emoji_picker", "material_adaptive_sheets"]

export async function getPackageDownloads() {
    const scores = await Promise.all(
        pubPackages.map((name) =>
            getJson(`https://pub.dev/api/packages/${name}/score`),
        ),
    )
    const counts = scores.map((score) => score?.downloadCount30Days)
    if (!counts.every((count) => typeof count === "number")) return "2,000+"
    return format(counts.reduce((sum, count) => sum + count, 0))
}

const user = "Henry-Hiles"

// Merged PRs to other people's projects: own accounts and orgs, and projects
// I maintain, are excluded.
const githubQuery = `author:${user} is:pr is:merged -user:${user} -user:QuadraticBot -user:federated-nexus -repo:flathub/page.kramo.Sly`

// Forgejo can't search PRs by author without logging in, so repos on other
// forges are listed by hand. Add new ones here. Numeric ids are for PR links.
const forgejoIds: Record<string, number> = {
    "forgejo.ellis.link": 110,
    "codeberg.org": 124200,
}
const forgejoRepos = [
    "forgejo.ellis.link/continuwuation/continuwuity",
    "codeberg.org/matrix-venator/venator",
    "codeberg.org/viperML/nix-maid",
    "codeberg.org/polyphony/chorus",
    "codeberg.org/UnifiedPush/flutter-connector",
    "codeberg.org/Cyberpipe/Peli-Kiera",
    "codeberg.org/HackerTrain/pages-sources",
    "codeberg.org/timedout/.profile",
]

/** Link to my PRs on a repo, given as "host/owner/name". */
export function mergedPrsUrl(repo: string) {
    const [host, ...path] = repo.split("/")
    if (host === "github.com")
        return `https://${repo}/pulls?q=${encodeURIComponent(`is:pr is:merged author:${user}`)}`
    return `https://${host}/${path.join("/")}/pulls?state=closed&poster=${forgejoIds[host]}`
}

async function getGithubMerged() {
    const json = await getJson(
        `https://api.github.com/search/issues?q=${encodeURIComponent(githubQuery)}&per_page=100`,
    )
    if (typeof json?.total_count !== "number") return undefined

    // Only the first 100 results are counted per repo; fine until there are more.
    const byRepo: Record<string, number> = {}
    for (const item of json.items) {
        const repo = item.repository_url.replace("https://api.github.com/repos/", "github.com/")
        byRepo[repo] = (byRepo[repo] ?? 0) + 1
    }
    return { total: json.total_count as number, byRepo }
}

async function getForgejoMerged(repo: string) {
    const [host, ...path] = repo.split("/")
    let merged = 0
    for (let page = 1; page <= 10; page++) {
        const items = await getJson(
            `https://${host}/api/v1/repos/${path.join("/")}/issues?type=pulls&state=closed&created_by=${user}&limit=50&page=${page}`,
        )
        if (!Array.isArray(items)) return undefined
        merged += items.filter((item) => item.pull_request?.merged).length
        if (items.length < 50) break
    }
    return merged
}

export async function getUpstream() {
    const [github, ...forgejo] = await Promise.all([
        getGithubMerged(),
        ...forgejoRepos.map(getForgejoMerged),
    ])

    const byRepo: Record<string, number> = { ...github?.byRepo }
    forgejoRepos.forEach((repo, i) => {
        if (forgejo[i]) byRepo[repo] = forgejo[i]
    })

    // If any source failed, show a safe lower bound rather than an undercount.
    if (!github || forgejo.some((count) => count === undefined))
        return { prs: "120+", projects: "40+", byRepo }

    const forgejoTotal = forgejo.reduce((sum, count) => sum! + count!, 0)!
    return {
        prs: format(github.total + forgejoTotal),
        projects: format(Object.keys(byRepo).length),
        byRepo,
    }
}
