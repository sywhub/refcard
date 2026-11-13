/* Common code for simulator and statistics. */
class SimStats extends BidSystem {
    // Make a sub div element for displaying the results.  This is to allow us to clear the results without affecting the menu.
    constructor() {
        super();
    }

    initDisplay() {
        var e = document.getElementById('ListDisplay');
        this.disp = document.createElement('div');
        this.disp.setAttribute('id', 'SimStat');
        this.disp.setAttribute('class', 'SimStat');
        e.appendChild(this.disp);
    }

    // From constructor, make selection menu
    makeSelect(parentDiv, lTxt, selId, optitems) {
        this.scenario = document.getElementById(selId);
        if (this.scenario == null) {
            var l = document.createElement('label');
            l.setAttribute('class', 'SelectLable');
            l.innerHTML = lTxt;
            l.setAttribute('for', selId)
            parentDiv.appendChild(l)
            this.scenario = document.createElement('select');
            this.scenario.setAttribute('id', selId);
            parentDiv.appendChild(this.scenario);
            optitems.forEach(s => {
                let opt = document.createElement('option');
                if (s == '-') {
                    opt.setAttribute('disabled', '');
                    opt.setAttribute('value', '');
                    opt.innerHTML = '&#x2500;'.repeat(4);
                } else {
                    opt.setAttribute('value', s);
                    opt.innerHTML = s;
                }
                this.scenario.appendChild(opt);
            });
        }
    }


}

/* Managing and displaying sample hands.  */
class Samples {
    constructor(n = 16) {
        this.sampleSize = n;
        this.samples = [];
    }

    pushSample(board, seat, handChoice, annotation) {
        if (this.samples.length >= this.sampleSize)
            return this.samples.length;

        let sObj = {'Hands': [], 'Annotation': annotation};
        let inc = 1;
        if (handChoice == 2) 
            inc = 2;
        else if (handChoice == 0)
            inc = 4;
        for (let i = 0; i < 4; i +=inc) {
            let sIdx = (seat+i) % 4;
            sObj.Hands.push(JSON.parse(JSON.stringify(board.seats[sIdx].hand)));
        }
        this.samples.push(sObj);
        return this.samples.length;
    }

    /*
     * Create a counter array if necessary under the assumed handler object.
     * Spread the samples evenly across the counter array.
     * Some counters could be zero.  OK.
     * 
     * "statObj" - the assumed handler object.
     */
    spreadSamples(statObj, map, board, seat, bIdx, s, offset) {
         if (this.samples.length >= this.sampleSize)
                return;

         if (!Object.hasOwn(statObj, 'Counter')) {
            if (!Object.hasOwn(statObj, 'ColHdrs'))
                return
            statObj.Counter = Array(statObj.ColHdrs.length-2).fill(0);
        }

        let idx = map.Columns.indexOf(bIdx)-offset;
        ++statObj.Counter[idx];

        let minCount = Math.min(...statObj.Counter);
        if (minCount == 0)
            minCount = 1;
        if (statObj.Counter[idx] <= minCount)
            this.pushSample(board, seat, 4, null);
        // Otherwise, not recording the sample.
    }

    // Display the samples
    // Samples all assumes the 1st seat to open, 3rd being its partner.
    showSamples(e, description, seq=null) {
        if (this.samples.length == 0)
            return;

        // First display on the screen.
        // Then generate the LIN lines for BBO.
        let row = 1;
        let bIdx = 1;
        e.insertAdjacentHTML('beforeend', `<h2>${description}</h2>`);
        let sampleDiv = document.getElementById('SamplesContents');
        if (sampleDiv == null) { 
            sampleDiv =document.createElement('div');
            sampleDiv.setAttribute('id', 'SamplesContents');
            e.appendChild(sampleDiv);
        }
        if (this.samples[0].Annotation != null)
            sampleDiv.setAttribute('style', `display: grid; grid-template-columns: 2vw 6vw repeat(4, 15vw); gap: 1vw;`);
        else
            sampleDiv.setAttribute('style', `display: grid; grid-template-columns: 2vw repeat(4, 15vw); gap: 1vw;`);
        for (const s of this.samples) {
            // Show only North and South
            sampleDiv.insertAdjacentHTML('beforeend', `<div class="Counter" style="grid-column: 1; grid-row: ${row};">${bIdx++}.</div>`);
            let sNext = [0];
            if (s.Hands.length > 2) 
                sNext.push(2);
            else if (s.Hands.length > 1) 
                sNext.push(1);
            let colIdx = 2;
            if (s.Annotation != null)
                sampleDiv.insertAdjacentHTML('beforeend', `<div class="Annotation" style="grid-column: ${colIdx++}; grid-row: ${row};">${s.Annotation}&nbsp;?</div>`);
            for (const sIdx of sNext) {
                let hObj = new Hand(s.Hands[sIdx]);
                let hStr = hObj.toString();
                sampleDiv.insertAdjacentHTML('beforeend', `<div class="Hand" style="grid-column: ${colIdx++}; grid-row: ${row};">${hStr}</div>`);
            }
            ++row;
        }
        this.showBBOLin(e);
    }

    showOneSample(e, idx) {
        let sampleDiv = document.getElementById('SamplesContents');
        if (this.samples[0].Annotation != null)
            sampleDiv.setAttribute('style', `display: grid; grid-template-columns: 2vw 10vw repeat(4, 15vw); gap: 1vw;`);
        else
            sampleDiv.setAttribute('style', `display: grid; grid-template-columns: 2vw repeat(4, 15vw); gap: 1vw;`);
        sampleDiv.insertAdjacentHTML('beforeend', `<div class="Counter" style="grid-column: 1; grid-row: ${idx};">${idx}.</div>`);
        let s = this.samples[idx-1];
        let sNext = [0];
        if (s.Hands.length > 2) 
            sNext.push(2);
        else if (s.Hands.length > 1) 
            sNext.push(1);
        let colIdx = 2;
        if (s.Annotation != null)
            sampleDiv.insertAdjacentHTML('beforeend', `<div class="Annotation" style="grid-column: ${colIdx++}; grid-row: ${idx};">${s.Annotation}&nbsp;?</div>`);
        for (const sIdx of sNext) {
            let hObj = new Hand(s.Hands[sIdx]);
            let hStr = hObj.toString();
            sampleDiv.insertAdjacentHTML('beforeend', `<div class="Hand" style="grid-column: ${colIdx++}; grid-row: ${idx};">${hStr}</div>`);
        }
    }



    /*
     * LIN output.
     * first "qx|o<n>|pn|S,W,N,E|st||md|<dealer>".  Dealer is the nth hand following.
     *   1 => South, 2 => West, 3 => North, 4 => East.
     * Then the hand for each seat: <Suit><Cards>, separated by comma.  Suit is S, H, D, C.  Cards are AKQJT98765432.  The 4th
     * seat can be omitted, BBO will fill in what's left.
     * Lastly, ends with "sv|<vul>|ah||rh|<description>|pg||".  Vul is o, n, e, b.
     * "qx|o<n>" must be consecutive.  "Dealer" must be sequential relative to the "o" number.
     */
    showBBOLin(e) {
        if (this.samples.length < 0 || this.samples[0].Hands.length < 4)
            return;

        let linDiv = document.createElement('div');
        e.appendChild(linDiv);
        linDiv.insertAdjacentHTML('beforeend', '<h3>BBO LIN:</h3>');
        let bIdx = 0;
        let vul = ['o', 'n', 'e', 'b'];
        let bboDiv = document.createElement('div');
        bboDiv.setAttribute('class', 'BBOLin')
        bboDiv.setAttribute('id', 'BBOLin')
        linDiv.appendChild(bboDiv);
        for (const s of this.samples) {
            let bbo = `qx|o${bIdx+1}|pn|S,W,N,E|st||md|${(bIdx+2)%4+1}`;
            let hString = '';
            // N or S are always the 1st or 2nd seat.
            // Arrange the hands so tha they are always the opening hand.
            let hIdx = [2, 0, 0, 2][bIdx%4];
            // Display all 4 hands.
            for (let i = 0; i < 4; i++) {
                let hObj = new Hand(s.Hands[(hIdx+i)%4]);
                hString = hObj.toString();
                hString = hString.replaceAll('10', 'T');
                for (const c of ['S', 'H', 'D', 'C']) 
                    hString = hString.replaceAll(`${Card.cHTML[Card.Codes[c]]}`, c);
                hString = hString.replaceAll(' ', '');
                bbo += `${hString},`;
            }
            let v = vul[(bIdx+Math.floor((bIdx)/4))%4];
            bbo = bbo.slice(0, -1); // remove the last comma
            bbo += `|rh||ah|Board ${bIdx+1}|sv|${v}|pg||` // the ending
            bboDiv.insertAdjacentHTML('beforeend', `${bbo}<br>`);
            ++bIdx;
        }
    }
}