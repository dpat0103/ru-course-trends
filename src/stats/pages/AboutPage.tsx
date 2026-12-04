import { useCampus } from "../campus";
import { ARCHIVE_REPO, SITE_NAME, SITE_REPO, SOC_URL } from "../config";
import { DELIVERY_LABEL } from "../format";

export function AboutPage() {
  const { meta } = useCampus();
  const first = meta?.terms[0]?.label;
  const last = meta?.terms[meta.terms.length - 1]?.label;
  const updated = meta ? new Date(meta.generatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;

  return (
    <>
      <section className="page-head">
        <h1>About the data</h1>
        <p className="lead">
          {SITE_NAME} is an unofficial, independent project. It isn't affiliated with or endorsed by Rutgers University.
        </p>
      </section>

      <section className="panel prose">
        <h2>Where it comes from</h2>
        <p>
          Everything here comes from the public <a href={SOC_URL}>Rutgers Schedule of Classes</a>, which lists every course and section
          for each term and campus. Rutgers still serves past terms back to Spring 2021, but there's no promise it will keep doing so. So
          each term is saved, exactly as Rutgers publishes it, in a public archive: <a href={ARCHIVE_REPO}>rutgers-soc-archive</a>. That
          repository keeps every version of every term, so anyone can check the numbers on this site against the source.
        </p>
        <p>
          This site covers {first ?? "Spring 2021"} to {last ?? "the latest term"} for New Brunswick, Newark and Camden
          {updated && <>, and was last rebuilt on {updated}</>}. The code is open at <a href={SITE_REPO}>ru-course-trends</a>.
        </p>

        <h2>How things are counted</h2>
        <ul>
          <li>
            <strong>Sections</strong> are the individual class listings with their own index numbers, including recitations, labs, research
            and independent study.
          </li>
          <li>
            <strong>Delivery</strong> is worked out from each section's meetings:
            <ul>
              <li>
                <em>{DELIVERY_LABEL.inPerson}</em>: a meeting has a building.
              </li>
              <li>
                <em>{DELIVERY_LABEL.online}</em>: meetings are online, or the section is marked as remote instruction.
              </li>
              <li>
                <em>{DELIVERY_LABEL.hybrid}</em>: both of the above.
              </li>
              <li>
                <em>{DELIVERY_LABEL.noRoom}</em>: it has a meeting time but no building.
              </li>
              <li>
                <em>{DELIVERY_LABEL.arranged}</em>: no set meeting time, as with research and independent study.
              </li>
            </ul>
            The "How classes are taught" chart leaves out the by-arrangement sections.
          </li>
          <li>
            <strong>Meeting times</strong> count each weekday a section meets: a Monday and Wednesday class counts once on each day.
          </li>
          <li>
            <strong>Instructors</strong> are listed exactly as Rutgers lists them, usually as last name and first name or initial. A
            lecturer listed on every recitation of a course is counted on each of those sections.
          </li>
        </ul>

        <h2>Limits</h2>
        <ul>
          <li>
            <strong>There are no enrollment, capacity or waitlist numbers.</strong> The Schedule of Classes doesn't publish them, so this
            site can show what was offered, not how full it was.
          </li>
          <li>
            <strong>Upcoming terms are incomplete.</strong> Rutgers lists them months early, before most instructors and some courses are
            added, so pages default to the current term.
          </li>
          <li>
            <strong>Names are matched exactly.</strong> Two people with the same listed name are combined, and one person listed two
            different ways shows up twice.
          </li>
          <li>
            <strong>Spring 2021 is coded differently.</strong> Remote classes then listed a campus but no building or room, and their
            remote status was only in the section comments.
          </li>
          <li>
            <strong>Subjects get renumbered or split</strong> (Social Work moved from 910 to 912 and 913), which shows up as one subject
            shrinking and another growing.
          </li>
        </ul>
      </section>
    </>
  );
}
