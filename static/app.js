// Global State
let allReleases = [];
let filteredReleases = [];
let currentFilter = 'all'; // 'all', 'feature', 'changed', 'deprecated'
let selectedReleaseId = null;

// DOM Elements
const releasesList = document.getElementById('releases-list');
const skeletonContainer = document.getElementById('skeleton-container');
const emptyState = document.getElementById('empty-state');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const btnCloseError = document.getElementById('btn-close-error');
const searchInput = document.getElementById('search-input');
const btnClearSearch = document.getElementById('btn-clear-search');
const btnResetFilters = document.getElementById('btn-reset-filters');

// Refresh Buttons & Spinners
const btnRefreshHeader = document.getElementById('btn-refresh-header');
const spinnerHeader = document.getElementById('spinner-header');
const btnRefreshSidebar = document.getElementById('btn-refresh-sidebar');
const spinnerSidebar = document.getElementById('spinner-sidebar');
const lastUpdatedTime = document.getElementById('last-updated-time');
const btnExportCsv = document.getElementById('btn-export-csv');

// Sidebar Nav Items & Badges
const navAll = document.getElementById('nav-all');
const navFeatures = document.getElementById('nav-features');
const navChanges = document.getElementById('nav-changes');
const navDeprecations = document.getElementById('nav-deprecations');
const badgeTotal = document.getElementById('badge-total');
const badgeFeatures = document.getElementById('badge-features');
const badgeChanges = document.getElementById('badge-changes');
const badgeDeprecations = document.getElementById('badge-deprecations');

// Composer Elements
const composerEmptyState = document.getElementById('composer-empty-state');
const composerFormState = document.getElementById('composer-form-state');
const selectedDateBadge = document.getElementById('selected-date-badge');
const selectedTitleBadge = document.getElementById('selected-title-badge');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountText = document.getElementById('char-count-text');
const progressCircle = document.querySelector('.progress-ring__circle');
const btnTweetShare = document.getElementById('btn-tweet-share');
const tagPills = document.querySelectorAll('.tag-pill');

// Mobile Elements
const mobileTweetBar = document.getElementById('mobile-tweet-bar');
const mobileBarText = document.getElementById('mobile-bar-text');
const btnMobileOpen = document.getElementById('btn-mobile-open');

// Progress Circle Constant Dimensions
const circleRadius = 14;
const circleCircumference = 2 * Math.PI * circleRadius;

// Initialize SVG Progress Ring
if (progressCircle) {
    progressCircle.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
    progressCircle.style.strokeDashoffset = circleCircumference;
}

// Initialize Lucide Icons on Load
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    fetchReleases(false);
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh actions
    btnRefreshHeader.addEventListener('click', () => fetchReleases(true));
    btnRefreshSidebar.addEventListener('click', () => fetchReleases(true));
    
    // Close error banner
    btnCloseError.addEventListener('click', () => {
        errorBanner.classList.add('hidden');
    });

    // Search input handlers
    searchInput.addEventListener('input', (e) => {
        const value = e.target.value.trim();
        if (value.length > 0) {
            btnClearSearch.style.display = 'flex';
        } else {
            btnClearSearch.style.display = 'none';
        }
        applyFiltersAndSearch();
    });

    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        btnClearSearch.style.display = 'none';
        applyFiltersAndSearch();
        searchInput.focus();
    });

    btnResetFilters.addEventListener('click', resetFilters);

    // Sidebar navigation filtering
    navAll.addEventListener('click', (e) => { e.preventDefault(); setFilter('all'); });
    navFeatures.addEventListener('click', (e) => { e.preventDefault(); setFilter('feature'); });
    navChanges.addEventListener('click', (e) => { e.preventDefault(); setFilter('changed'); });
    navDeprecations.addEventListener('click', (e) => { e.preventDefault(); setFilter('deprecated'); });

    // Tweet Composer Character Count & Editor events
    tweetTextarea.addEventListener('input', updateTweetCharacterCount);
    
    // Hashtags Helper
    tagPills.forEach(pill => {
        pill.addEventListener('click', () => {
            const hashtag = pill.getAttribute('data-tag');
            appendHashtag(hashtag);
        });
    });

    // Share action
    btnTweetShare.addEventListener('click', shareOnTwitter);
    
    // Export CSV action
    if (btnExportCsv) {
        btnExportCsv.addEventListener('click', exportToCSV);
    }
    
    btnMobileOpen.addEventListener('click', () => {
        // If mobile sticky bar is clicked, it opens the share intent or scrolls to composer
        if (selectedReleaseId) {
            // Check if we are on a smaller screen, scroll to composer, or trigger direct share
            if (window.innerWidth <= 1024) {
                // On mobile, let's open the Twitter web intent directly with current composer text!
                shareOnTwitter();
            }
        }
    });
}

// Fetch Releases from API
async function fetchReleases(forceRefresh = false) {
    showLoading(true);
    errorBanner.classList.add('hidden');
    
    // Start rotation animations
    if (forceRefresh) {
        spinnerHeader.classList.add('spinning');
        spinnerSidebar.classList.add('spinning');
    }

    try {
        const response = await fetch(`/api/releases?refresh=${forceRefresh}`);
        const result = await response.json();

        if (result.success) {
            allReleases = result.releases.map(release => {
                // Determine tags dynamically based on HTML headers inside feed content
                const tags = extractTagsFromContent(release.content);
                return { ...release, tags };
            });
            
            // Update last updated timestamp
            if (result.last_fetched) {
                const date = new Date(result.last_fetched);
                lastUpdatedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + 
                    ' - ' + date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
            }
            
            updateSidebarCounts();
            applyFiltersAndSearch();
        } else {
            showError(result.error || "Failed to parse releases feed.");
        }
    } catch (err) {
        showError("Network error. Failed to connect to the Flask server: " + err.message);
    } finally {
        showLoading(false);
        spinnerHeader.classList.remove('spinning');
        spinnerSidebar.classList.remove('spinning');
    }
}

// Show/Hide Loading Skeleton State
function showLoading(isLoading) {
    if (isLoading) {
        skeletonContainer.classList.remove('hidden');
        releasesList.classList.add('hidden');
        emptyState.classList.add('hidden');
    } else {
        skeletonContainer.classList.add('hidden');
        releasesList.classList.remove('hidden');
    }
}

// Show Error Banner
function showError(message) {
    errorMessage.textContent = message;
    errorBanner.classList.remove('hidden');
    // Scroll to top to see error
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Extract Category Tags dynamically from entry HTML content
function extractTagsFromContent(htmlContent) {
    const tags = new Set();
    const cleanHtml = htmlContent.toLowerCase();

    // Check for explicit h3 tags which Google uses for updates
    if (cleanHtml.includes('<h3>feature</h3>') || cleanHtml.includes('feature:')) {
        tags.add('feature');
    }
    if (cleanHtml.includes('<h3>changed</h3>') || cleanHtml.includes('<h3>fixed</h3>') || cleanHtml.includes('changed:') || cleanHtml.includes('fixed:')) {
        tags.add('changed');
    }
    if (cleanHtml.includes('<h3>deprecated</h3>') || cleanHtml.includes('<h3>deprecated</h3>') || cleanHtml.includes('deprecated:')) {
        tags.add('deprecated');
    }
    
    // Fallback/keyword checks if no header tags found
    if (tags.size === 0) {
        if (cleanHtml.includes('feature') || cleanHtml.includes('support for') || cleanHtml.includes('introduced') || cleanHtml.includes('is now available')) {
            tags.add('feature');
        } else if (cleanHtml.includes('deprecat') || cleanHtml.includes('decommission') || cleanHtml.includes('end of support') || cleanHtml.includes('will be removed')) {
            tags.add('deprecated');
        } else if (cleanHtml.includes('change') || cleanHtml.includes('fix') || cleanHtml.includes('resolve') || cleanHtml.includes('bug') || cleanHtml.includes('correct')) {
            tags.add('changed');
        } else {
            tags.add('notice'); // generic notice
        }
    }

    return Array.from(tags);
}

// Update badges count in the sidebar
function updateSidebarCounts() {
    const counts = { all: allReleases.length, feature: 0, changed: 0, deprecated: 0 };
    
    allReleases.forEach(release => {
        if (release.tags.includes('feature')) counts.feature++;
        if (release.tags.includes('changed')) counts.changed++;
        if (release.tags.includes('deprecated')) counts.deprecated++;
    });

    badgeTotal.textContent = counts.all;
    badgeFeatures.textContent = counts.feature;
    badgeChanges.textContent = counts.changed;
    badgeDeprecations.textContent = counts.deprecated;
}

// Set active navigation filter
function setFilter(filterType) {
    currentFilter = filterType;
    
    // Update active nav class
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    
    if (filterType === 'all') navAll.classList.add('active');
    else if (filterType === 'feature') navFeatures.classList.add('active');
    else if (filterType === 'changed') navChanges.classList.add('active');
    else if (filterType === 'deprecated') navDeprecations.classList.add('active');
    
    applyFiltersAndSearch();
}

// Apply filter and search text in real-time
function applyFiltersAndSearch() {
    const query = searchInput.value.toLowerCase().trim();
    
    filteredReleases = allReleases.filter(release => {
        // 1. Tag filter
        if (currentFilter !== 'all') {
            if (!release.tags.includes(currentFilter)) return false;
        }
        
        // 2. Search query filter
        if (query.length > 0) {
            const matchTitle = release.title.toLowerCase().includes(query);
            const matchDate = release.formatted_date.toLowerCase().includes(query);
            const matchContent = release.content.toLowerCase().includes(query);
            return matchTitle || matchDate || matchContent;
        }
        
        return true;
    });

    renderReleases();
}

// Reset Filters
function resetFilters() {
    searchInput.value = '';
    btnClearSearch.style.display = 'none';
    setFilter('all');
}

// Render release notes cards list
function renderReleases() {
    releasesList.innerHTML = '';
    
    if (filteredReleases.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    filteredReleases.forEach(release => {
        const isSelected = release.id === selectedReleaseId;
        
        // Build card HTML
        const card = document.createElement('article');
        card.className = `release-card ${isSelected ? 'selected-card' : ''}`;
        card.id = `card-${release.id.replace(/[^a-zA-Z0-9]/g, '_')}`;
        
        // Build tag badges
        let tagsHtml = '';
        release.tags.forEach(tag => {
            let label = tag.charAt(0).toUpperCase() + tag.slice(1);
            if (tag === 'changed') label = 'Change/Fix';
            tagsHtml += `<span class="tag tag-${tag}">${label}</span>`;
        });
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-title-container">
                    <h3 class="card-date">${release.formatted_date}</h3>
                    <div class="tags-row">${tagsHtml}</div>
                </div>
                <div class="card-actions">
                    <button class="btn-card-link" onclick="copyCardToClipboard('${release.id}', this)" title="Copy text to clipboard">
                        <i data-lucide="copy"></i>
                    </button>
                    ${release.link ? `
                        <a href="${release.link}" target="_blank" class="btn-card-link" title="Open official release notes page">
                            <i data-lucide="external-link"></i>
                        </a>
                    ` : ''}
                </div>
            </div>
            
            <div class="release-content">
                ${release.content}
            </div>
            
            <div class="card-footer-actions">
                <button class="btn-select-tweet ${isSelected ? 'selected' : ''}" onclick="toggleSelectRelease('${release.id}')">
                    <i data-lucide="twitter"></i>
                    <span>${isSelected ? 'Selected' : 'Select for Tweet'}</span>
                </button>
            </div>
        `;
        
        releasesList.appendChild(card);
    });
    
    // Re-initialize lucide icons for newly added elements
    lucide.createIcons();
}

// Handles selecting a release card for Twitter Composer
window.toggleSelectRelease = function(id) {
    if (selectedReleaseId === id) {
        // Deselect if already selected
        selectedReleaseId = null;
        closeComposer();
    } else {
        selectedReleaseId = id;
        const release = allReleases.find(r => r.id === id);
        if (release) {
            openComposer(release);
        }
    }
    
    // Rerender list to show selected state class
    renderReleases();
};

// Open the Tweet Composer with a prefilled draft
function openComposer(release) {
    composerEmptyState.classList.add('hidden');
    composerFormState.classList.remove('hidden');
    
    selectedDateBadge.textContent = release.formatted_date;
    
    // Extract a nice category header name (Feature, Changed, Deprecated)
    let typeLabel = "Release Note";
    if (release.tags.includes('feature')) typeLabel = "Feature Update";
    else if (release.tags.includes('deprecated')) typeLabel = "Deprecation Notice";
    else if (release.tags.includes('changed')) typeLabel = "Change & Fix Details";
    selectedTitleBadge.textContent = typeLabel;
    
    // Auto-generate the tweet draft from the HTML content
    tweetTextarea.value = generateDefaultTweet(release);
    
    // Update character limit styling
    updateTweetCharacterCount();
    
    // Mobile sticky bar details
    mobileBarText.textContent = `Selected: BigQuery - ${release.formatted_date}`;
    mobileTweetBar.classList.remove('hidden');
    
    // Focus the composer textarea for convenience
    tweetTextarea.focus();
}

// Close/Deselect Composer
function closeComposer() {
    selectedReleaseId = null;
    composerEmptyState.classList.remove('hidden');
    composerFormState.classList.add('hidden');
    mobileTweetBar.classList.add('hidden');
}

// Generate Tweet Text draft from release HTML content
function generateDefaultTweet(release) {
    // 1. Parse HTML text contents using a temporary element
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = release.content;
    
    // Remove any code blocks or complex structures to keep tweet clean
    const preBlocks = tempDiv.querySelectorAll('pre');
    preBlocks.forEach(pre => pre.remove());
    
    const tableBlocks = tempDiv.querySelectorAll('table');
    tableBlocks.forEach(tbl => tbl.remove());

    // Extract raw text
    let rawText = tempDiv.innerText || tempDiv.textContent || "";
    
    // Let's clean up white spaces
    rawText = rawText.replace(/\r?\n|\r/g, ' ') // replace newlines with space
                     .replace(/\s+/g, ' ')       // collapse multiple spaces
                     .trim();

    // 2. Draft construction
    let intro = `Google BigQuery update (${release.formatted_date}): `;
    
    // Let's add some emoji based on tag
    if (release.tags.includes('feature')) intro = `🚀 BigQuery Update (${release.formatted_date}): `;
    else if (release.tags.includes('deprecated')) intro = `⚠️ BigQuery Deprecation (${release.formatted_date}): `;
    else if (release.tags.includes('changed')) intro = `🔧 BigQuery Fix/Change (${release.formatted_date}): `;
    
    let suffix = `\n\nRead details: ${release.link || 'https://cloud.google.com/bigquery/docs/release-notes'}\n#BigQuery #GoogleCloud`;
    
    // Calculate how many characters we have left for the main description
    const limit = 280;
    const reservedChars = intro.length + suffix.length;
    const availableChars = limit - reservedChars - 5; // offset for safety
    
    let description = rawText;
    if (description.length > availableChars) {
        description = description.slice(0, availableChars - 3) + "...";
    }
    
    return `${intro}${description}${suffix}`;
}

// Update progress ring and characters warning color as user types
function updateTweetCharacterCount() {
    const text = tweetTextarea.value;
    const count = text.length;
    const remaining = 280 - count;
    
    // Update text counter
    charCountText.textContent = remaining;
    
    // Style text counter based on remaining characters
    charCountText.classList.remove('warning', 'danger');
    if (remaining <= 0) {
        charCountText.classList.add('danger');
    } else if (remaining <= 40) {
        charCountText.classList.add('warning');
    }
    
    // Update SVG progress ring
    if (progressCircle) {
        const percentage = Math.min(count / 280, 1);
        const offset = circleCircumference - (percentage * circleCircumference);
        progressCircle.style.strokeDashoffset = offset;
        
        // Progress color update
        if (count >= 280) {
            progressCircle.style.stroke = 'var(--color-danger)';
        } else if (count >= 240) {
            progressCircle.style.stroke = 'var(--color-warning)';
        } else {
            progressCircle.style.stroke = 'var(--twitter-blue)';
        }
    }
    
    // Disable/Enable sharing button
    if (count > 280 || count === 0) {
        btnTweetShare.disabled = true;
        btnTweetShare.style.opacity = 0.5;
        btnTweetShare.style.pointerEvents = 'none';
    } else {
        btnTweetShare.disabled = false;
        btnTweetShare.style.opacity = 1;
        btnTweetShare.style.pointerEvents = 'auto';
    }
}

// Append Hashtag to composer textarea
function appendHashtag(hashtag) {
    let currentText = tweetTextarea.value.trim();
    
    if (currentText.includes(hashtag)) {
        return; // hashtag already exists
    }
    
    // Insert before or after existing hashtags
    if (currentText.length > 0) {
        tweetTextarea.value = `${currentText} ${hashtag}`;
    } else {
        tweetTextarea.value = hashtag;
    }
    
    updateTweetCharacterCount();
    tweetTextarea.focus();
}

// Open Twitter Web Intent
function shareOnTwitter() {
    const text = tweetTextarea.value;
    if (text.length > 0 && text.length <= 280) {
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    }
}

// Copy single release note clean text to clipboard
window.copyCardToClipboard = function(id, btn) {
    const release = allReleases.find(r => r.id === id);
    if (!release) return;
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = release.content;
    
    // Remove tables and pre blocks for clean copying
    const preBlocks = tempDiv.querySelectorAll('pre');
    preBlocks.forEach(pre => pre.remove());
    
    const tableBlocks = tempDiv.querySelectorAll('table');
    tableBlocks.forEach(tbl => tbl.remove());
    
    const bodyText = tempDiv.innerText || tempDiv.textContent || "";
    const plainText = `Google BigQuery Update (${release.formatted_date}):\n\n${bodyText.trim()}\n\nOfficial Link: ${release.link || 'https://cloud.google.com/bigquery/docs/release-notes'}`;
    
    // Attempt modern copy
    const performCopy = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(plainText);
        } else {
            // Fallback for non-secure contexts
            const textArea = document.createElement("textarea");
            textArea.value = plainText;
            textArea.style.position = "fixed";  // prevent scrolling to bottom
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            try {
                document.execCommand('copy');
                document.body.removeChild(textArea);
                return Promise.resolve();
            } catch (err) {
                document.body.removeChild(textArea);
                return Promise.reject(err);
            }
        }
    };
    
    performCopy().then(() => {
        // Swap copy icon with success check icon
        const iconEl = btn.querySelector('i');
        if (iconEl) {
            btn.innerHTML = `<i data-lucide="check" style="color: var(--color-success)"></i>`;
            lucide.createIcons();
            
            setTimeout(() => {
                btn.innerHTML = `<i data-lucide="copy"></i>`;
                lucide.createIcons();
            }, 2000);
        }
    }).catch(err => {
        console.error('Copy failed:', err);
        alert('Failed to copy to clipboard.');
    });
};

// Export currently filtered list of release notes to CSV
function exportToCSV() {
    if (filteredReleases.length === 0) {
        alert("No release notes available to export.");
        return;
    }
    
    const headers = ["Date", "Title", "Categories", "Content", "Official Link"];
    
    const rows = filteredReleases.map(release => {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = release.content;
        
        // Remove code blocks and tables to keep cells clean in CSV representation
        const preBlocks = tempDiv.querySelectorAll('pre');
        preBlocks.forEach(pre => pre.remove());
        const tableBlocks = tempDiv.querySelectorAll('table');
        tableBlocks.forEach(tbl => tbl.remove());
        
        const plainContent = (tempDiv.innerText || tempDiv.textContent || "").trim();
        const categories = release.tags.join(', ');
        
        return [
            release.formatted_date,
            release.title,
            categories,
            plainContent,
            release.link
        ];
    });
    
    const escapeCSVValue = (val) => {
        if (val === null || val === undefined) return '';
        let formatted = val.toString().replace(/"/g, '""'); // escape double quotes
        if (formatted.includes(',') || formatted.includes('"') || formatted.includes('\n') || formatted.includes('\r')) {
            formatted = `"${formatted}"`;
        }
        return formatted;
    };
    
    const csvContent = [
        headers.map(escapeCSVValue).join(','),
        ...rows.map(row => row.map(escapeCSVValue).join(','))
    ].join('\r\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10);
    
    link.setAttribute("href", url);
    link.setAttribute("download", `bigquery_releases_${dateStr}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
