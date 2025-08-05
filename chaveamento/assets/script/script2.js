class TournamentBracket {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.statusElement = document.getElementById('status-message');
        this.championElement = document.getElementById('champion-display');
        this.championNameElement = document.getElementById('champion-name');
        this.controlsElement = document.getElementById('round-controls');
        this.confirmBtn = document.getElementById('confirm-btn');
        this.teams = [];
        this.rounds = [];
        this.currentRoundIndex = 0;
        this.selectedWinners = {};
        this.tournamentCompleted = false;
    }

    addTeams(teamNames, randomize = false) {
        // Aleatoriza a ordem se necessário
        if (randomize) {
            teamNames = this.shuffleArray([...teamNames]);
        }
        this.teams = teamNames.map(name => ({ name, active: true }));
        this.generateBracket();
    }

    // Função para embaralhar array (Fisher-Yates)
    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    generateBracket() {
        this.container.innerHTML = '';
        this.rounds = [];
        this.currentRoundIndex = 0;
        this.selectedWinners = {};
        this.championElement.style.display = 'none';
        this.tournamentCompleted = false;

        const teamCount = this.teams.length;
        if (teamCount < 2) {
            this.statusElement.textContent = 'Adicione pelo menos 2 times para começar';
            this.controlsElement.style.display = 'none';
            return;
        }

        let roundCount = Math.ceil(Math.log2(teamCount));
        if (roundCount < 1) roundCount = 1;

        // Criar rodadas
        for (let i = 0; i < roundCount; i++) {
            const round = {
                name: i === roundCount - 1 ? 'Final' : 
                      i === roundCount - 2 ? 'Semifinais' : 
                      i === roundCount - 3 ? 'Quartas' : `Rodada ${i + 1}`,
                matches: [],
                completed: false
            };
            this.rounds.push(round);
        }

        // Preencher primeira rodada
        const firstRound = this.rounds[0];
        const firstRoundMatches = Math.pow(2, roundCount - 1);
        
        // Preenche apenas com os times existentes, sem adicionar "A definir"
        for (let i = 0; i < Math.min(firstRoundMatches, Math.ceil(teamCount / 2)); i++) {
            const team1 = this.teams[i * 2] || { name: '', active: false };
            const team2 = this.teams[i * 2 + 1] || { name: '', active: false };
            
            // Só adiciona a partida se pelo menos um time existir
            if (team1.name !== '' || team2.name !== '') {
                firstRound.matches.push({
                    team1,
                    team2,
                    winner: null
                });
            }
        }

        // Preencher rodadas seguintes com espaços vazios
        for (let i = 1; i < this.rounds.length; i++) {
            const prevRound = this.rounds[i - 1];
            const currentRound = this.rounds[i];
            
            for (let j = 0; j < Math.ceil(prevRound.matches.length / 2); j++) {
                currentRound.matches.push({
                    team1: { name: '', active: false },
                    team2: { name: '', active: false },
                    winner: null
                });
            }
        }

        this.controlsElement.style.display = 'block';
        this.updateStatus();
        this.renderBracket();
    }

    renderBracket() {
        this.container.innerHTML = '';
        const bracketEl = document.createElement('div');
        bracketEl.className = 'bracket';

        this.rounds.forEach((round, roundIndex) => {
            const roundEl = document.createElement('div');
            roundEl.className = `round ${round.completed ? 'completed' : ''} ${roundIndex === this.currentRoundIndex ? 'current' : ''}`;

            const roundTitleEl = document.createElement('h3');
            roundTitleEl.textContent = round.name;
            roundEl.appendChild(roundTitleEl);

            const matchesEl = document.createElement('div');
            matchesEl.className = 'matches';

            round.matches.forEach((match, matchIndex) => {
                // Não renderiza partidas completamente vazias
                if (match.team1.name === '' && match.team2.name === '' && match.winner === null) {
                    return;
                }

                const matchEl = document.createElement('div');
                matchEl.className = 'match';

                // Times da partida
                const team1El = document.createElement('div');
                team1El.className = `team ${match.team1.active ? '' : 'empty'} ${this.selectedWinners[`${roundIndex}-${matchIndex}`] === match.team1.name ? 'selected' : ''}`;
                team1El.textContent = match.team1.name || ' ';
                if (roundIndex === this.currentRoundIndex && !round.completed && match.team1.active && match.team1.name) {
                    team1El.onclick = () => this.selectWinner(roundIndex, matchIndex, 'team1');
                }
                matchEl.appendChild(team1El);

                const team2El = document.createElement('div');
                team2El.className = `team ${match.team2.active ? '' : 'empty'} ${this.selectedWinners[`${roundIndex}-${matchIndex}`] === match.team2.name ? 'selected' : ''}`;
                team2El.textContent = match.team2.name || ' ';
                if (roundIndex === this.currentRoundIndex && !round.completed && match.team2.active && match.team2.name) {
                    team2El.onclick = () => this.selectWinner(roundIndex, matchIndex, 'team2');
                }
                matchEl.appendChild(team2El);

                // Conectores entre partidas
                if (roundIndex < this.rounds.length - 1) {
                    const connectorEl = document.createElement('div');
                    connectorEl.className = 'connector';
                    matchEl.appendChild(connectorEl);
                }

                matchesEl.appendChild(matchEl);
            });

            roundEl.appendChild(matchesEl);
            bracketEl.appendChild(roundEl);
        });

        this.container.appendChild(bracketEl);
    }

    selectWinner(roundIndex, matchIndex, team) {
        if (roundIndex !== this.currentRoundIndex || this.rounds[roundIndex].completed || this.tournamentCompleted) {
            return;
        }

        const match = this.rounds[roundIndex].matches[matchIndex];
        const selectedTeam = match[team];
        
        if (!selectedTeam.active || !selectedTeam.name) return;
        
        // Armazena a seleção temporária
        this.selectedWinners[`${roundIndex}-${matchIndex}`] = selectedTeam.name;
        
        // Verifica se todas as partidas têm vencedores selecionados
        this.checkRoundSelections(roundIndex);
        
        // Atualiza a renderização
        this.renderBracket();
    }

    checkRoundSelections(roundIndex) {
        const round = this.rounds[roundIndex];
        const allMatchesHaveSelection = round.matches.every((match, i) => {
            // Considera apenas partidas com pelo menos um time
            if (match.team1.name === '' && match.team2.name === '') return true;
            return this.selectedWinners[`${roundIndex}-${i}`] !== undefined;
        });
        
        this.confirmBtn.disabled = !allMatchesHaveSelection;
    }

    confirmWinners() {
        const currentRound = this.rounds[this.currentRoundIndex];
        
        // Aplica as seleções como vencedores oficiais
        currentRound.matches.forEach((match, matchIndex) => {
            const winnerKey = `${this.currentRoundIndex}-${matchIndex}`;
            if (this.selectedWinners[winnerKey]) {
                match.winner = this.selectedWinners[winnerKey];
            }
        });
        
        currentRound.completed = true;
        
        // Avança os vencedores para a próxima rodada se não for a final
        if (this.currentRoundIndex < this.rounds.length - 1) {
            this.advanceWinnersToNextRound();
            this.currentRoundIndex++;
            this.selectedWinners = {};
            this.confirmBtn.disabled = true;
        } else {
            // Torneio finalizado
            this.showChampion();
            this.controlsElement.style.display = 'none';
            this.tournamentCompleted = true;
        }
        
        this.updateStatus();
        this.renderBracket();
    }

    advanceWinnersToNextRound() {
        const currentRound = this.rounds[this.currentRoundIndex];
        const nextRound = this.rounds[this.currentRoundIndex + 1];
        
        currentRound.matches.forEach((match, matchIndex) => {
            if (match.winner) {
                const nextMatchIndex = Math.floor(matchIndex / 2);
                const nextMatch = nextRound.matches[nextMatchIndex];
                
                const positionInNextMatch = matchIndex % 2 === 0 ? 'team1' : 'team2';
                
                nextMatch[positionInNextMatch] = {
                    name: match.winner,
                    active: true
                };
            }
        });
    }

    showChampion() {
        const finalMatch = this.rounds[this.rounds.length - 1].matches[0];
        this.championNameElement.textContent = finalMatch.winner;
        this.championElement.style.display = 'block';
        this.createConfetti();
    }

    createConfetti() {
        const container = document.getElementById('confetti-container');
        container.innerHTML = ''; // Limpa confetes anteriores
        
        // Cria confetes apenas no canto superior direito
        for (let i = 0; i < 100; i++) {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            
            // Posiciona no canto superior direito (últimos 20% da tela)
            const left = 80 + Math.random() * 20;
            
            // Configurações de animação
            confetti.style.left = left + 'vw';
            confetti.style.top = '-20px';
            confetti.style.width = (Math.random() * 10 + 8) + 'px';
            confetti.style.height = (Math.random() * 10 + 8) + 'px';
            confetti.style.borderRadius = Math.random() > 0.5 ? '50%' : '0';
            confetti.style.animationDuration = (Math.random() * 2 + 2) + 's';
            confetti.style.animationDelay = (Math.random() * 0.5) + 's';
            
            container.appendChild(confetti);
            
            // Remove o confete após a animação
            setTimeout(() => {
                confetti.remove();
            }, 5000);
        }
    }

    updateStatus() {
        if (this.rounds.length === 0) return;
        
        const currentRound = this.rounds[this.currentRoundIndex];
        
        if (currentRound.completed) {
            if (this.currentRoundIndex === this.rounds.length - 1) {
                this.statusElement.textContent = 'Torneio concluído!';
            } else {
                this.statusElement.textContent = `Selecione os vencedores da ${this.rounds[this.currentRoundIndex].name}`;
            }
        } else {
            const selectedCount = Object.keys(this.selectedWinners).length;
            const totalMatches = currentRound.matches.filter(m => m.team1.name || m.team2.name).length;
            this.statusElement.textContent = `Selecione os vencedores da ${currentRound.name} (${selectedCount}/${totalMatches} selecionados)`;
        }
    }

    resetTournament() {
        this.generateBracket();
    }
}

let tournamentBracket;
let teamsList = [];

function initializeTournament() {
    tournamentBracket = new TournamentBracket('bracket-container');
    updateTeamList();
}

function addTeam() {
    const teamInput = document.getElementById('team-input');
    const teamName = teamInput.value.trim();
    
    if (teamName) {
        teamsList.push(teamName);
        teamInput.value = '';
        updateTeamList();
        teamInput.focus(); // Mantém o foco no campo de input
    }
}

function handleKeyPress(event) {
    // Verifica se a tecla pressionada foi Enter (código 13)
    if (event.keyCode === 13) {
        addTeam();
        event.preventDefault(); // Evita o comportamento padrão do Enter
    }
}

function removeTeam(index) {
    teamsList.splice(index, 1);
    updateTeamList();
}

function updateTeamList() {
    const teamListElement = document.getElementById('team-list');
    teamListElement.innerHTML = '';
    
    if (teamsList.length === 0) {
        teamListElement.innerHTML = '<div style="color: #999; text-align: center;">Nenhum time adicionado</div>';
        return;
    }
    
    teamsList.forEach((team, index) => {
        const teamItem = document.createElement('div');
        teamItem.className = 'team-item';
        teamItem.innerHTML = `
            <span>${team}</span>
            <span class="remove-team" onclick="removeTeam(${index})">✕</span>
        `;
        teamListElement.appendChild(teamItem);
    });
}

function createNewTournament() {
    const randomizeOrder = document.getElementById('randomize-checkbox').checked;
    
    if (teamsList.length < 2) {
        alert('Por favor, adicione pelo menos 2 times para criar um torneio.');
        return;
    }
    
    tournamentBracket = new TournamentBracket('bracket-container');
    tournamentBracket.addTeams(teamsList, randomizeOrder);
}

function confirmWinners() {
    if (tournamentBracket) {
        tournamentBracket.confirmWinners();
    }
}

function resetTournament() {
    if (tournamentBracket) {
        tournamentBracket.resetTournament();
    }
}
