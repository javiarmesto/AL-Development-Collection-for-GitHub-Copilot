codeunit 50950 "BRI 043 Checks"
{
    Subtype = Test;

    [Test]
    procedure EligibilityMatrix()
    var
        Incident: Record "BRI Incident";
        State: Integer;
        Priority: Integer;
        Expected: Boolean;
    begin
        if Mgt.CanEscalateToCritical(Incident) then
            Error('An empty number was accepted.');
        Incident."No." := 'BRI-043';
        for State := 0 to 6 do
            for Priority := 0 to 3 do begin
                Incident.Status := Enum::"BRI Incident Status".FromInteger(State);
                Incident.Priority := Enum::"BRI Incident Priority".FromInteger(Priority);
                Expected := (State <= 3) and (Priority <= 2);
                if Mgt.CanEscalateToCritical(Incident) <> Expected then
                    Error('Unexpected outcome for %1 / %2.', State, Priority);
            end;
        Incident.Status := Incident.Status::"BRI 043 Extra";
        Incident.Priority := Incident.Priority::Low;
        if Mgt.CanEscalateToCritical(Incident) then
            Error('Unknown status accepted.');
        Incident.Status := Incident.Status::New;
        Incident.Priority := Incident.Priority::"BRI 043 Extra";
        if Mgt.CanEscalateToCritical(Incident) then
            Error('Unknown priority accepted.');
    end;

    [Test]
    procedure EscalateOnce()
    var
        Incident: Record "BRI Incident";
        Log: Record "BRI Incident Comment";
    begin
        CreateIncident(Incident);
        Mgt.EscalateToCritical(Incident);
        Incident.Get(Incident."No.");
        Incident.TestField(Priority, Incident.Priority::Critical);
        Incident.TestField(Status, Incident.Status::"Pending Customer");
        Incident.TestField(Description, 'BRI-043');
        asserterror Mgt.EscalateToCritical(Incident);
        Log.SetRange("Incident No.", Incident."No.");
        if Log.Count() <> 1 then
            Error('Exactly one log entry expected.');
        Log.FindFirst();
        Log.TestField("Comment Type", Log."Comment Type"::Escalation);
        if (StrPos(Log.Comment, Format(Incident.Priority::Medium)) = 0) or
           (StrPos(Log.Comment, Format(Incident.Priority::Critical)) = 0) then
            Error('The previous and new priority must appear in the comment.');
    end;

    [Test]
    procedure RejectClosed()
    var
        Incident: Record "BRI Incident";
        Log: Record "BRI Incident Comment";
    begin
        CreateIncident(Incident);
        Incident.Status := Incident.Status::Closed;
        Incident.Modify(true);
        asserterror Mgt.EscalateToCritical(Incident);
        Incident.Get(Incident."No.");
        Incident.TestField(Priority, Incident.Priority::Medium);
        Log.SetRange("Incident No.", Incident."No.");
        if not Log.IsEmpty() then
            Error('An ineligible incident acquired a comment.');
    end;

    [Test]
    procedure CardReflectsPriorityChanges()
    var
        Incident: Record "BRI Incident";
        Category: Record "BRI Incident Category";
        Card: TestPage "BRI Incident Card";
    begin
        CreateIncident(Incident);
        Category.Code := Incident."No.";
        Category."Default Priority" := Incident.Priority::Critical;
        Category.Insert(true);
        Card.OpenEdit();
        Card.GoToRecord(Incident);
        if not Card.EscalateToCritical.Enabled() then
            Error('Expected enabled action.');
        Card."Category Code".SetValue(Category.Code);
        if Card.EscalateToCritical.Enabled() then
            Error('Indirect priority change did not disable the action.');
        Card.Priority.SetValue(Incident.Priority::Low);
        if not Card.EscalateToCritical.Enabled() then
            Error('Direct priority change did not restore the action.');
        Card.EscalateToCritical.Invoke();
        if Card.EscalateToCritical.Enabled() then
            Error('Action still enabled after escalation.');
        Card.Close();
    end;

    local procedure CreateIncident(var Incident: Record "BRI Incident")
    begin
        Incident."No." := CopyStr(DelChr(Format(CreateGuid()), '=', '{}-'), 1, MaxStrLen(Incident."No."));
        Incident.Description := 'BRI-043';
        Incident.Priority := Incident.Priority::Medium;
        Incident.Insert(true);
        Incident.Status := Incident.Status::"Pending Customer";
        Incident.Modify(true);
    end;

    var
        Mgt: Codeunit "BRI Incident Management";
}
